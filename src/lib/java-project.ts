/** Assemble a standalone Maven reactor from an immutable runtime revision. */
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import { execa } from 'execa'

import { initializeJavaBonds } from './java-bonds.js'

/** Find the enclosing API or the API paired with a React app. */
export function detectJavaProject(start: string): string | undefined {
  for (let dir = start; ; dir = dirname(dir)) {
    if (isJavaProject(dir)) return dir
    if (isJavaProject(join(dir, 'api'))) return join(dir, 'api')
    if (dirname(dir) === dir) return undefined
  }
}

const revision = '26e44449bdab6b96a2700838b10dd7ab562deef1'
const repository = 'https://github.com/molecule-dev/molecule.git'

/** Distinguish generated applications from unrelated Maven projects. */
export function isJavaProject(dir: string): boolean {
  return ['molecule.java.json', 'pom.xml', 'mvnw'].every((path) => existsSync(join(dir, path)))
}

const application = `package app;

import dev.molecule.ResourceConfiguration;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Import;

@SpringBootApplication
@Import(ResourceConfiguration.class)
public class Application {
  public static void main(String[] args) {
    SpringApplication.run(Application.class, args);
  }
}
`

const smokeTest = `package app;

import static org.junit.jupiter.api.Assertions.assertNotNull;

import dev.molecule.BondRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;

class ApplicationTest {
  @Test
  void bootsSpringWithApplicationScopedRegistry() {
    try (var context =
        SpringApplication.run(
            Application.class, "--server.port=0", "--SQLITE_PATH=target/test.db")) {
      var registry = context.getBean(BondRegistry.class);
      for (String module :
          context.getEnvironment().getProperty("molecule.modules", "").split(",")) {
        if (!module.isEmpty()) assertNotNull(context.getBean(module));
      }
      assertNotNull(registry.require("database", Object.class));
      assertNotNull(registry.require("rate-limit", Object.class));
      if (context.getEnvironment().containsProperty("molecule.leadership")) {
        assertNotNull(registry.require("instance-leadership", Object.class));
      }
      if (context.getEnvironment().containsProperty("molecule.oauth.gitlab")) {
        assertNotNull(registry.require("oauth", "gitlab", Object.class));
      }
      if (context.getEnvironment().containsProperty("molecule.ai-decisions.jeff")) {
        assertNotNull(registry.require("ai-decisions", "jeff", Object.class));
      }
      if (context.getEnvironment().containsProperty("molecule.ai-summarization.molecule")) {
        assertNotNull(registry.require("ai-summarization", "molecule", Object.class));
      }
      if (context.getEnvironment().containsProperty("molecule.ai-decisions.molecule")) {
        assertNotNull(registry.require("ai-decisions", "molecule", Object.class));
      }
      for (String type :
          new String[] {"ai-summarization", "ai-classification", "ai-rag", "ai-decisions"}) {
        if (context.getEnvironment().containsProperty("molecule." + type + ".llm")) {
          assertNotNull(registry.require(type, "llm", Object.class));
        }
      }
      if (context.getEnvironment().containsProperty("molecule.payments")) {
        String name = context.getEnvironment().getRequiredProperty("molecule.payments");
        String id = name.equals("capture") ? "stripe" : name;
        assertNotNull(registry.require("payments", id, Object.class));
      }
      for (String key :
          new String[] {
            "crypto-prices",
            "equity-prices",
            "weather",
            "fx-rates",
            "two-factor",
            "ocr",
            "pdf",
            "document-text",
            "image",
            "screenshots",
            "channel",
            "text-provenance",
            "webhook",
            "push-notifications",
            "web-content",
            "web-search",
            "geolocation",
            "flights",
            "hotels",
            "travel",
            "ai-image-generation",
            "ai-speech",
            "ai-translation",
            "agent-transcript",
            "i18n",
            "uptime",
            "uploads",
            "cache",
            "queue",
            "secrets",
            "emails",
            "analytics",
            "search",
            "logger",
            "sms",
            "feature-flags",
            "permissions",
            "audit",
            "error-tracking",
            "encryption",
            "jwt",
            "ai-vector-store",
            "ai-embeddings",
            "realtime",
            "content",
            "deploy-rollout",
            "monitoring",
            "process-lifecycle",
            "upstream-balancer",
            "sitemap"
          }) {
        if (context.getEnvironment().containsProperty("molecule." + key)) {
          assertNotNull(registry.require(key, Object.class));
        }
      }
    }
  }
}
`

/** Fetch only the Maven runtime and generate a buildable Spring Boot application. */
export async function createJavaProject(
  root: string,
  name: string,
  requested: string[],
  install: boolean,
): Promise<string[]> {
  await mkdir(root, { recursive: true })
  const stage = await mkdtemp(join(root, '.java-'))
  const created: string[] = []
  try {
    const git = async (...args: string[]): Promise<void> => {
      await execa('git', args, { cwd: stage })
    }
    await git('init', '-q')
    await git('remote', 'add', 'origin', repository)
    await git('fetch', '--depth=1', '--no-tags', '--filter=blob:none', 'origin', revision)
    await git(
      'sparse-checkout',
      'set',
      '--no-cone',
      ...[
        'pom.xml',
        'mvnw',
        'mvnw.cmd',
        '.mvn',
        'core/pom.xml',
        'core/src/main',
        'spring-boot/pom.xml',
        'spring-boot/src/main',
      ].map((path) => '/java/' + path),
    )
    await git('checkout', '--detach', revision)
    const api = join(stage, 'java')
    const pom = join(api, 'spring-boot/pom.xml')
    const source = await readFile(pom, 'utf8')
    await writeFile(
      pom,
      source.replace(
        '</project>',
        `  <build>
    <finalName>application</finalName>
    <plugins>
      <plugin>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-maven-plugin</artifactId>
        <version>\${spring-boot.version}</version>
        <executions><execution><goals><goal>repackage</goal></goals></execution></executions>
      </plugin>
    </plugins>
  </build>
</project>`,
      ),
    )
    for (const [path, content] of [
      ['main/java/app/Application.java', application],
      ['test/java/app/ApplicationTest.java', smokeTest],
      [
        'main/resources/application.properties',
        'server.address=127.0.0.1\nserver.port=4000\nspring.config.import=classpath:molecule.properties\n',
      ],
    ] as const) {
      const file = join(api, 'spring-boot/src', path)
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, content, { flag: 'wx' })
    }
    const packages = await initializeJavaBonds(api, name, revision, requested)
    if (!existsSync(join(root, '.gitignore')))
      await writeFile(join(api, '.gitignore'), 'target/\n*.db\n*.db-*\n')
    const entries = await readdir(api)
    for (const entry of entries)
      if (existsSync(join(root, entry))) throw new Error(`Java project would overwrite ${entry}`)
    if (install) await execa('./mvnw', ['-B', 'verify'], { cwd: api })
    for (const entry of entries) {
      const target = join(root, entry)
      await rename(join(api, entry), target)
      created.push(target)
    }
    return packages
  } catch (error) {
    for (const path of created) await rm(path, { recursive: true, force: true })
    throw error
  } finally {
    await rm(stage, { recursive: true, force: true })
  }
}
