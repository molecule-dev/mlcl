/**
 * The agent guidance a scaffolded project receives: one path-neutral owner.
 *
 * Three artifacts are delivered:
 *
 *  - the canonical shared skills authored under
 *    `templates/.agents/skills/<name>/SKILL.md` (`capability-first` is the
 *    reuse-before-writing workflow). `patterns/` and `examples/` are reserved
 *    non-skill directory names (see {@link RESERVED_SKILL_DIRS}) excluded from
 *    skill indexing.
 *  - the project skills authored under `templates/project-skills/<name>/SKILL.md`
 *    (database, fix-build, security): how a Molecule project's own code is
 *    written. They are the same files the Molecule harness's sandbox scaffold
 *    delivers, so every harness reads one text. Unlike the shared skills,
 *    `mlcl setup` never installs them into a harness, since they describe a
 *    Molecule project's layout and would mislead in any other codebase, and a
 *    project receives only those that fit its shape ({@link PROJECT_SKILL_SCOPE}).
 *  - `molecule-packages/SKILL.md`, the framework-scoped @molecule catalog,
 *    rendered from `registry.json` by the existing `buildCatalog` owner (this
 *    module adds no second scorer).
 *
 * Keys are RELATIVE to `.agents/skills` (`<name>/SKILL.md`) so every caller
 * adapts its own root: a local scaffold writes `<project>/.agents/skills/...` and
 * molecule-dev maps the same keys under `/workspace/.agents/skills/`. The one
 * per-environment piece is the catalog HEADER (how a package is added and where
 * `node_modules` lives differ between a scaffolded checkout and a pre-installed
 * sandbox), so that text stays with each adapter while the skill bodies and the
 * catalog body are shared.
 *
 * @module
 */

import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { lstat, mkdir, readFile, realpath, rm, rmdir, symlink, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, sep } from 'node:path'

import { CLI_COMMAND } from '#cli-command'

import { buildCatalog, type CatalogStack } from './catalog-generator.js'
import type { Registry } from './schema.js'

/** Directory (relative to a project root) the skills are written under. */
export const AGENT_SKILLS_DIR = '.agents/skills'

/**
 * Directories beside the shared skills that are corpora, not skills. Mirrors the
 * exclusion the molecule-dev executor's discovery applies, so a scaffolded
 * project and a sandbox list the same names.
 */
export const RESERVED_SKILL_DIRS: ReadonlySet<string> = new Set(['patterns', 'examples'])

/** Where the project skills are authored, relative to an mlcl `templates/` directory. */
export const PROJECT_SKILLS_DIR = 'project-skills'

/** Where explicit-invocation command skills (`/molecule-upgrade`, etc.) live under `templates/`. */
export const COMMAND_SKILLS_DIR = 'command-skills'

/** Which project shapes a project skill applies to. */
interface ProjectSkillScope {
  /** The project has an API (`api`), an app (`app`), or either (both listed). */
  readonly sides: ReadonlyArray<'api' | 'app'>
  /** App frameworks its examples are written for; absent when any framework fits. */
  readonly frameworks?: readonly string[]
}

/**
 * Every active project skill and the projects it applies to. A skill directory without an
 * entry here (and not listed in {@link RETIRED_PROJECT_SKILL_NAMES}) is refused, so every new
 * skill is scoped on purpose.
 */
export const PROJECT_SKILL_SCOPE: Readonly<Record<string, ProjectSkillScope>> = {
  database: { sides: ['api'] },
  'fix-build': { sides: ['api', 'app'] },
  security: { sides: ['api', 'app'] },
}

/**
 * Project skills retired after their rules moved into package documentation, generated resource
 * clients, and ESLint checks. Recognized by exact historical SHA-256 digests so upgrades can
 * safely remove unmodified stock copies while preserving user-edited or custom skills.
 */
export const RETIRED_PROJECT_SKILL_NAMES: ReadonlySet<string> = new Set([
  'api-patterns',
  'app-patterns',
  'auth',
  'bond-system',
  'i18n',
  'styling',
  'testing',
])

/**
 * Exact historical SHA-256 digests (UTF-8, LF-normalized) of stock `SKILL.md` bodies for the
 * seven retired project skills across all shipped revisions and project layouts (`full-stack`,
 * `api`, and `app`).
 */
export const HISTORICAL_RETIRED_PROJECT_SKILL_DIGESTS: Readonly<
  Record<string, ReadonlySet<string>>
> = {
  'api-patterns': new Set([
    '11dabafc226d19493bbb102128c5463952ec0cf3208e6be82a9735c91fe7008f',
    '3081124c6e3a5e736114db44886f4664cdd8bf257f0eede56ad96124f3ac6c76',
    '36f746606badbb469f0ae5783ace2b3d50f373162ee9eb3026a89f87780d0689',
    '5c22949bdda592884b3f78744ab1da905033ca225c06e7ba1cb4d2f3bfc4d7d4',
    '89a96b5b0c55291ee9493028c483ea0c1644f5fa2f57f16896151c321548708a',
    '8bfd42c31298f5d6de152b8bfdd174d6679d4e5fe4f2e8f77e4cb1928e8b54c4',
    '8d8532c2e598864433e394d3328ccb8a61d7e8463d5ca40cfc81f6034fb57ae7',
    '98b981ea1e2096058e65a0c0404304fe284ebbf1d1f49fb22a096e26d2471000',
    '9dc13d59c35324846c811969ec27e61374896bf553163c983059f4798c6b80e8',
    'ae5a77b64b4148fc697a690fc434c68082a6a182fd75e0cc32ff38754ae241f2',
    'b7b4ae7a4fca5853f68ca10bb038c0d7d5e33f2b7220daa03cd686344b596105',
    'd8b3688e842376891dfaa7c3743072e15467605d18f499c4f6f2377be69b2625',
    'e6663079e1e78b65698fae2bc01839b8f64804184abc1c32f29e3e54de540faa',
    'e8161e860f3fa3000d97f65dba74532903b534506e4227d79253f2f7bffa75fe',
    'eb5a056f326dadc0fcf395c94e1e08e328a40f970a109ee710133c0560af370a',
    'f05584be78eca7764ff7e42c95755b127d721e62ce54bf131a08be6fab914580',
    'f1f8f68493dd243c05ace5d5e8cb7623f0c681fcfed8c07b2b642792b151629b',
  ]),
  'app-patterns': new Set([
    '10d689efbe4b534265c61356281ec20eba5208232e1b931c6e91773de4240545',
    '1261727efdbf6971a26d2d3124ddad1bd314b629d4e88b96bf1373eab53e900f',
    '20b907f5265ceecfdca5d7da9f6de64ab6f155a022be45ede497d14b2ac64177',
    '2734bb093a0f0d75011671c31cc9907737db5b7897080cc4a4e052466bda2b5b',
    '28b3f8e33e209d6d08058387dccb4a47cd6646e8fb38bfbaec11084cf659af33',
    '33b558fcf1679ef99fb78b466234943ec378236398f0293ab68d344537e9300e',
    '37c494ed8f7289fc372a60ba2f2d3a8a99aa39f6d2b45234f7c30a04d98780c6',
    '3f58b8ec8db9e36bf1e6414a8db9994a5c442ed180f148a5b218cf3e5d954b46',
    '403ab1baed74360fdfa4a74bc9e9c5a98669261d1b5d5622aa5a0621ec92df78',
    '41a71fabb32da6e9f1d4fc0289ec5851bfd277bc15b854f2be9121ea60e02285',
    '54e49d065f86b6f663f3cffa25e4218f8efc33315c19e7beb27469177f7a8189',
    '5b696b0146315570561140a270a60e287a68dc0c903ebf0a1907d4097e4d433a',
    '5da080a0a82cf6dd9413542b376b195cefca1a033c224e8d1205acdf41eea3d1',
    '63a6fc45c05ba1f49c7d75b1d43213fd34b1d2d2827d618fcecec410827ca1a0',
    '7c5c9d96d4d1844da4ce9559f8c60a75b0de2992c94a0e0dcca89c5cf304a244',
    '88de1c2a12b32128a27138ab010a4491b10f89c5737dd86b99feb73b1c4b477f',
    '88f3a73cc45b2e9810a31e782822ff9b92a0347a112ea7af3e0916a18d7540ef',
    '8cc316d938036c46a5ea3dc312d73af124be077a50a4956733254d0b578de467',
    '90133f1fa333fd8a19c122ae54b5f778683c434f9510307b67590be577b77a37',
    '9a9feac52a0f9eaa2bf6ba4a0a8fe6f928d9314bafd749e1433d68610aeb009d',
    '9bcf6eaabdf8909a57d210e9bcc0ed20ba6847b60b5dbb3a79297ae39b17d825',
    '9f54a330561416b6b7ad84d88c0d932e8e37befaabdfa9bab3d24909e1e1083a',
    'a03c20419c69b5f0d469d3dda024e5ed07c0173c5944b314822dc3aafd782751',
    'bd6c56bc9f32807868e677776e81eb3d65db378b1b0a2776a96e9ad4fb093f91',
    'd692d39d8df93fa84a9f9f9a2c1740729426e37517be9f95ab6fa2e5e6c1de8f',
    'd9f21faa52a6a24a1b7fdef9fa98e1a4b9ca775e90adc2b2a0863e6286c7b6b3',
    'e3f6f8b2cd7c1e564d2bafd29c45fddc3e797f9708c64c1beb82a45da74ed2ae',
    'f4c292eedf497a8277e87498400ebb63cf1e55f1e85161b915be5a5c68fd1def',
  ]),
  auth: new Set([
    '177c1a77f611b61a17fdcebc18977240f3ad4d1daa8fc21e40595c61c441fff7',
    '1b3e31978faeee8affadddc226898ade9a7c0a21ee28c65c4761e3040b50e523',
    '1f100258f7edce2b27c56e283fb20959767a007385d3828e45b528748bebddd8',
    '31efa0d39c4f31c62aabba3dcf37948bf09e9068622e32316af93db1828db35e',
    '6b76b2d855d6f2ee328926707946415fd0ac87704fde40d5a467af02f29a329a',
    'b9a7fe74261a9a31ff06459970f3bd5973b0581ac6b1104d60fb87e971678f2c',
    'c15fabfed2b99176c20895f7a5861d85804c56aac256d5eb8bee202250231ff9',
    'c5156cd18cb8852d2367e008ea1b34940ad5df6fc2e79a1f0a6dd4b7eb02a818',
    'cab0cc373a404bda7b67b1a95c402745e698126dfb20a6a2a4c5b46904f6b29d',
    'e9bb2d7a9e7748e4b06137f1c413ed14645c94caae80c9a5c0cde3d4c8c79011',
    'ef1ad12d7185d0cbfc3c3221d3b099e8995194a5f0c9649f36af7f0cb72bad5d',
    'faa188f343d5cf62374cdd0c4f4f763584dd9e13c9580358c1e56e9c7f9e17f9',
  ]),
  'bond-system': new Set([
    '1ef0b273a0d83368b3bef58cc4c2de7ac9ad812d8ca057277f501d98c85a80ee',
    '42162f7c7f508d92ef4541d82fb4ea00fe89b5024e066d713cbac68d2b816e66',
    '4ef986a3f42456de955d9bfd83598d729c21b6f3f7c2afa5950cd02798e890a7',
    '54ebb1328a5be9d5eecbcdf7b31461fb3161803454173f97affb055017cd8abf',
    '70922008e5ead6161af80ceac0236d516c237bce3511381ae61ed69477f9ca81',
    '9af81fa740b431662e1ee294d1ffcbee58bf42c7d485da60367c23d7cd447629',
    'a0bb3844bc4acf3447c50524aa23957d5d15322fa0a367832cdba9c3b5a6a531',
    'c96758ff0953beed4a6cf3b3e98b7247fe748cd5f64de5539b0d471c187f3136',
    'd3e2a406eb79e7d1069cb759c34acc9054bde5a9be678e939d17a1eece05f96e',
    'd5f0558489d2d0262cd643593cb3e819a5ec7c31632af5cb0075eefdd4fc0660',
    'ff8e198f7952ca22bda5ae53b42fcfd1aa895f2bc58c10c5cb792e469d7bd808',
  ]),
  i18n: new Set([
    '11cfe63313718cbc5edccb0f2e38780a06c1de2b4acc9ed7ed58a764bd37efcf',
    '2b7ff03efe9e4a646f6a472b5ff0230bf6b26f6c2b4a89f2af6125843572d691',
    '5d03f2ac7179a1c394c4e4fa9124a07bb9226ef7e78f7a32ef83f958b242d534',
    '64e600c56b2935c7c7ba0a9b57fda2ac194f5a474193ed7288a481e2fe103742',
    'af040d5aa8a189c7ee714a21ee71f2cd77f53999a43de7f1e2cb65e21de458a1',
    'ee1355225781859cab21ed43060fdafb09460044e241d15ea623f2595da62777',
  ]),
  styling: new Set([
    '1fe7c24fd6094cad66085828f410ab3f1a36e06bf65081de67217ec3c48cb49c',
    '4b6b8dc3202a19a789bac7013009bee285dcbac421e980a6f4126e9e1ca488e5',
    '638e1c02e388bcbb326c71667628350086f73fdd735efe907e5022e30a2613d5',
    '6cb76f3e4bb40cf0d4f65e8ab9a080896c2addc2989dbe826d64f2d6d24b2cba',
    '8b777fcf66323a122bf47e6ac61fb73ab9e698beaba3bd809b67805f55d115db',
    'aab080de3096a410342864f1e4d9f2746afae32d2486a928d3f0ad95ee045376',
    'af86eff295f2d24153edf078af45e0ff62c54bdc8ee9bd0d41e8a7a7a657fe10',
    'd3778c16abdca126631dbfc912da8cc1be81a4196c53687d542fafe28c41d7bd',
    'd7952e374706c2fd217ce3db3612c9afbfa247425d6ca131a9083369b826b873',
    'e8caa518440ecf6f696e52633069dd330d2240f4d36ffefdedf722781dee3e3e',
    'e9e253c7edf4036fed0b5ac58fb15e59cd8848780a5d5656a69d306b25858988',
    'f74a850d23a8f20a11efb43303b5ff6a3e580f42cac775e493694d982f193190',
    'f9d46c0e96f74462168d0f4420f944ae677bd1cf348c9883501f667ffdf285d0',
    'fce6aff9bcb35946726737f869941c1938b7b6c98bcfd70ef00b808d8d475a5e',
  ]),
  testing: new Set([
    '009e2873b2f5da4c029c6e97d49458daf5a461808096a7de524d75478b5d7400',
    '03f40fef95fdd3e6f8b81abcdda30303f9009900f43dcd8c371e01b0c19532f0',
    '0797f1d73bcd42afd68433e7fc3451622de437c6e469e84ae2660d526b679b07',
    '0b43d5b03685c24630f9c81324e8812a2a7ea29da2997a634d84b84bc9b359e4',
    '0d7fa51990398ecf1a929024f4784b834aec58e1f1b34ec39af32857055365e6',
    '16e0576814fb6ec76786be1a40281a0599cc038f40b46f553e5ef3306ed262de',
    '18114039904b875860f5c930954f7ad3c1e015b61edd9664bd977c582478627c',
    '1e4c8e10b5bdb6ae87cbbdc449a59858cb127b7c496923bf210de55a37f3e446',
    '20ebc3786fb552c269ceed188b4cc625ca5638548129f6ef8dbfdeb8ea8fba29',
    '21403f66a7e532f02be6dca2687048a78cc29b9ed75fde23019316c60cd1dc40',
    '22573992ae98715c39fe9ca02d2ed38b70b6ec2e9d4d7264ee6c16ab7cfda6b2',
    '248fe6526393f2de3d8ecde830f09ef37ec400a768d0c6a2fc88314c940cedc8',
    '2701eab55281a59e63ca53375603a24fa0e3c1a14cdc4612e1881a1218827b25',
    '297f15098268cc99b95384aa63c70412074ea16e967acc7dead615b8b5647349',
    '2c68bab95a90d2f82ed3317373b8b3b8cce12ac480b5100cb8f89efe7e531938',
    '2e0ef29b61af4c5d8fc5e335539fe2d73bf8a2db0de55c17a5d6d16d2ee7685c',
    '2ecd32a42db8f70cd3a011448ba68a72942f33319998b3cb78ffe8dff2fed67c',
    '3473a324c83fd4e8e29192e6926560147bb45b14c978c973e8155633342bea7f',
    '3a025fe6b362d593c06368b4ff40e03203e82e2ece4e59266bef8366d3dfd0ea',
    '3b9742a70fe3ad9c9f42cd711822f3eaf925514d760fcf1820a10badfced48bd',
    '3ce2bbeb9414eb214469d5967413ea3c2ade7ef301f55174149ae8869db6d898',
    '3ee3c83c5e814882fc13354ed525bdb0b5df890077bd5db0090e8c7ed0cc4821',
    '4d7c23d5ed49eaf28b9d5c56d7db41ce6f6c38ff59dc4351bed3d2ae3b1eec84',
    '4fcd51404c218ac427606abfa816982abe9ec4589822630d7b7dabe35f016856',
    '505e1a11cd3fab454885cc15cce35a907911a12e6ce6e3e9fe03cb2b3e325009',
    '51ae6f8f1fd804eee571e9b0a621ad2ac9acfeb656baa974b5b0348a2c7be318',
    '52a3368bca86b720984f0a7dc8c39aa35f2cd88cca29f439064fbc3987a53457',
    '56087b0e4a93140000bf799cc291aac41b25ee11cf0a3c5ed07501fc7e3eda7b',
    '599408e80ddf055b3f307c510c36bc951e5cb3722f69a81f25cf4a2563aed318',
    '5c128fffdaa3e354ae76b5a00f069b27e890dcce824db2822d7b86725c227844',
    '5d9a8a130743083282e93e4dc0d83f655eacaecb56515940993f2461b5fdb952',
    '603a20c6d51386179e390c4476e11b85b16d549d92db90bdb3426570c20bcda8',
    '60dc4b1566cd2279e21ebec322911c2be02b538faa8ebfc6dc42de30942192c7',
    '6640fb2563bcfe6389bb9d68d8bab03545f59385e322b1473a324cf3cc05beff',
    '66a1f7206ab6ca960b19e06eef8c63284d69a03eab0399b6fda199ff97e66712',
    '6950802f891ae71967b406e18b220fe827336516808b7d5b2757158b239f2470',
    '6bd77ad1bb82a6edd716d19dff454e3ff5dd53d8f9156f73352810e2d991fc08',
    '6ca756c182ed33107663dfe673302eff4fde1c5a2488b2d8049d014c5d8cb3e0',
    '6df45fd6e62a4b59113f843f022f1dad4ca6b294ee26cc08102a817f711eea1e',
    '6e31e8d3458c8b2e2750ac633af8c075bb3cadaf68b9d19568361374507492f2',
    '76b71977b314db35717df2486279d72098c1b3bd4aa851f99e7652368a5e5946',
    '775e2805ecd411b279e06fad5b123c3d72c881036e35c496b1dc6df926f1e74d',
    '7f38fde13622ef76ba39176e75f24abf5714dfc3352bf514842cb6eeb994e2f7',
    '85608868969e99eceedd60128c8a1dadb0bd0f3bdd017d165c471d4bc7d8a8e1',
    '85e78738b38aa29a44c6ea9a7b375e2280fb9255fc92bf1441c41cdd5de1ae83',
    '8767aa27022f5d8ad53459ddc1b1dcfbf8380d780e211b12d43c8728f0fc7cc0',
    '87f570ae59f9814998fd9cbd6d5f11f6dd99529a9faeb52c72aa31aff55ff4a0',
    '891af287127fdd23e0bc8d2bfa9c9a874aa0dc62bdd55a5adf7f1339726dd039',
    '897d8407c2a99826cff4fc29923a3dc52b996f7555259c96eff7fd3d028bb017',
    '949b190d122afc1daac883d71d3eb34f1166aae25bc8490bba3a51b3430eecb7',
    '950818e34ec75e0ada79a295efa80bce2a989450c64b9c356ddfe5a8ede07c63',
    '9f6cafe008f493e0c20376969714b88e2ac287fd9e7c674418f481180041bd3a',
    'a54dd06345a503ad97e84ace50aa18630405c20ef875bdc91d1ae91010159a56',
    'aebea7c2f187bb74922f80cd65bc13a03a82d9dd5984282c143438ed4dc8b503',
    'b05137aa31fb6e16938384b4e0b378d3f4491ac41492df188d6f18fb914d2734',
    'b54ce283c35d8c1136ea7e649c2aac72f0b7f4aac2782d5a10d1dcf3015f8533',
    'b5ffb77b5cc7df9a9e71796dec6a414085d39d91b4495d3500999a089078d821',
    'b793b0f578d558013a2e0b35c3abd1f6e486792cf5d2f48aa847761aab7761c6',
    'b7f375c1ddbb28c856516df470d0317b11634a9f11f8078ccd383ca6286b6034',
    'bd2600dfa7f7b5fcf3fd7bdf9c78b540ed0aff0eac5cb55b5c12768b69faedc7',
    'bd9e4ff66b8a790333a01f2b15f097c6ba5d6c6e8a45696de7f5adca74477913',
    'c34fbf7ee3a904d59d6356a5d973e2edab9bf1210ca046520b5a7ffce3a7f1f4',
    'c7861ea1c7cc959ab016eb24acff51d70f57d0db2bde05e92527f4037e8553fc',
    'ca4000223c7851c771fee06c9893e6abc5e808d16fca60827f48724d4c23910c',
    'd58b2df2cefd4ae7909fec50849b97f56c39d8cac661fb54fcaf14fef731abc0',
    'd65da17bf70243b3b392b430e5836d1b9c2b9fa1eff3cfc3f5ab73365b873f16',
    'd68f8a7ba722411e44ebffe39c784ee6ec93aeddcedc70c43e674d967a68902f',
    'd766a6552737682972229a8e9dc6ef4c4b6d3d355c8baff61bc661a1f41914ee',
    'd8621b3dac3284137f71a4254a731a474691ef08e618656889826c72252cafff',
    'd982d8284db0ffbec0da96639ee08065f4daecf4e77c240a6d20ffd47418e171',
    'e038a71b8f9c6eec1c5ff3feeb2335e14e6db0376ce04cb70d60f68eea7255cc',
    'e272a5351f5c86367d9862718237cea7fbab04f05d9c4bfbf48529eb2122448d',
    'e3b628092de77cb65a9c9d441908d2745d92766b5a389f8d97d18433c01d77ba',
    'e47ae8da05a98e34d757380c822f7ad83d72420d17866692ed961c2c1504ae6b',
    'e5ad4f734bff980d5ff6d630f5e773024a5002ea17c9fda0db65b3e97b8d4044',
    'e75db37d9bf2fad49a1869a17c46086f815acd501770a6c82b95f15fb2463fd4',
    'e918bb7821c3a33bc5213d2848a8e331bec11f18e50ed9c9fb9e2ae85207f1a2',
    'f41b2cbff2731764d572411fa8653150b58c1c656f3e7ef8cb6d6153b085e3c4',
    'fba7b1bc5043374e39fa6d0dee08135d206a9f17aeb94d9f7f2ea9a9578e80bc',
    'feea35afe30e8d53a68f7490a708d9946c4d02204696e0428f10d0b75f04e3dd',
  ]),
}

function sha256SkillLf(content: string): string {
  return createHash('sha256').update(content.replace(/\r\n/g, '\n'), 'utf8').digest('hex')
}

/**
 * True when `skillName` is one of the seven retired project skills AND `content` matches an exact
 * historical stock digest (LF-normalized). Edited, custom same-name, or unknown-version skills
 * always return `false`.
 *
 * @param skillName - Historical skill directory name to check against retired stock digests.
 * @param content - UTF-8 `SKILL.md` contents.
 * @returns Whether `content` is an unmodified historical stock retired skill.
 */
export function isStockRetiredProjectSkill(skillName: string, content: string): boolean {
  const digests = HISTORICAL_RETIRED_PROJECT_SKILL_DIGESTS[skillName]
  if (!digests) return false
  return digests.has(sha256SkillLf(content))
}

/**
 * Remove unmodified historical copies of retired project skills under `<projectRoot>/.agents/skills/`,
 * while strictly preserving user-edited files, custom same-name skills, unknown historical versions,
 * and symlinks (including any symlink pointing outside the project root).
 *
 * @param projectRoot - Absolute path to the project root.
 * @returns Project-relative paths removed and preserved.
 */
export async function pruneRetiredProjectSkills(
  projectRoot: string,
): Promise<{ removed: string[]; preserved: string[] }> {
  const removed: string[] = []
  const preserved: string[] = []
  const skillsRoot = join(projectRoot, AGENT_SKILLS_DIR)
  let boundary: string
  try {
    boundary = await realpath(projectRoot)
    const agentsDir = join(projectRoot, '.agents')
    const agentsStat = await lstat(agentsDir)
    if (agentsStat.isSymbolicLink() || !agentsStat.isDirectory()) return { removed, preserved }
    const skillsStat = await lstat(skillsRoot)
    if (skillsStat.isSymbolicLink() || !skillsStat.isDirectory()) return { removed, preserved }
    const relSkills = relative(boundary, await realpath(skillsRoot))
    if (relSkills === '..' || relSkills.startsWith(`..${sep}`) || isAbsolute(relSkills)) {
      return { removed, preserved }
    }
  } catch (_error) {
    return { removed, preserved }
  }

  for (const name of RETIRED_PROJECT_SKILL_NAMES) {
    const skillDir = join(skillsRoot, name)
    const skillFile = join(skillDir, 'SKILL.md')
    const relPath = join(AGENT_SKILLS_DIR, name, 'SKILL.md')
    let dirStat
    try {
      dirStat = await lstat(skillDir)
    } catch (_error) {
      continue
    }
    if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) {
      preserved.push(relPath)
      continue
    }
    let fileStat
    try {
      fileStat = await lstat(skillFile)
    } catch (_error) {
      continue
    }
    if (fileStat.isSymbolicLink() || !fileStat.isFile()) {
      preserved.push(relPath)
      continue
    }
    let resolvedFile: string
    try {
      resolvedFile = await realpath(skillFile)
    } catch (_error) {
      preserved.push(relPath)
      continue
    }
    const relResolved = relative(boundary, resolvedFile)
    if (relResolved === '..' || relResolved.startsWith(`..${sep}`) || isAbsolute(relResolved)) {
      preserved.push(relPath)
      continue
    }
    let content: string
    try {
      content = await readFile(skillFile, 'utf8')
    } catch (_error) {
      preserved.push(relPath)
      continue
    }
    if (isStockRetiredProjectSkill(name, content)) {
      await rm(skillFile, { force: true })
      await rmdir(skillDir).catch(() => undefined)
      removed.push(relPath)
    } else {
      preserved.push(relPath)
    }
  }
  return { removed, preserved }
}

/**
 * The sides a project of this shape has. Status pages are their own shapes and get
 * no project skill.
 *
 * @param projectType - A `mlcl create --type` value.
 * @returns The sides, empty for a shape the project skills do not describe.
 */
function projectSides(projectType: string): Array<'api' | 'app'> {
  switch (projectType) {
    case 'full-stack':
    case 'desktop':
      return ['api', 'app']
    case 'api':
      return ['api']
    case 'app':
    case 'static':
      return ['app']
    default:
      return []
  }
}

/**
 * Point a project skill's paths at a single-workspace project. The skills are written
 * for the full-stack layout (`api/src/…`, `app/src/…`); an API-only project's
 * `api/src/handlers` is `src/handlers`, and an app-only project's `app/src/pages`
 * is `src/pages`. Routes (`/api/…`) and package names (`@molecule/api-…`) are left
 * alone, the same guard molecule.dev's path baking uses.
 *
 * @param content - The skill text.
 * @param sides - The project's sides.
 * @returns The text with the one workspace's prefix removed.
 */
function forProjectLayout(content: string, sides: ReadonlyArray<'api' | 'app'>): string {
  if (sides.length !== 1) return content
  return content.replace(new RegExp(`(^|[^/\\w.-])${sides[0]}/`, 'g'), '$1')
}

/**
 * Static HTML (`--type static --framework none`) security skill delivered instead of the
 * React/Express/SQL persistence skill, focusing on HTML escaping, URL/path safety, and
 * keeping secrets out of generated `dist/` output.
 */
export const STATIC_NODE_SECURITY_SKILL = `---
name: security
description: Security rules for static HTML generation. Read before interpolating text, Markdown, URLs, attributes, or external data into generated HTML, feeds, or dist/ files.
---

# Security (Static HTML Generator)

## 1. Escape all untrusted text and attributes

- Escape every interpolated string (titles, descriptions, tags, author names, URLs, attributes, RSS/Atom fields) with \`escapeHtml(...)\` from \`@molecule/app-markdown-marked\`.
- Never concatenate raw front matter, filenames, or external data directly into HTML templates or attribute values (\`href="..."\`, \`title="..."\`, \`content="..."\`).
- Avoid raw HTML passthrough in Markdown renderers unless input is strictly author-owned or sanitized with a parser-backed allowlist (never a regex sanitizer).

## 2. Validate URLs and output paths

- Allow only safe URL schemes (\`http:\`, \`https:\`, \`mailto:\`, or validated relative paths via \`withBase(...)\`) in generated \`href\` and \`src\` attributes; reject \`javascript:\`, \`data:\`, and \`vbscript:\` URLs.
- Keep \`BASE_PATH\` and every emitted file path inside the staging / \`dist/\` root (use \`normalizeBasePath\`, \`resolveMountedDir\`, and path containment checks so \`..\` segments or symlinks cannot escape \`dist/\`).
- Guard JSON embedded inside \`<script>\` tags by escaping \`<\` (for example \`.replace(/</g, '\\\\u003c')\`).

## 3. Keep secrets out of static output

- Never write \`.env\` values, API keys, tokens, private keys, or local filesystem paths into generated HTML, JSON, RSS/Atom feeds, \`llms.txt\`, or \`public/\` assets.
- Preserve \`verifyStagedOutput()\` in \`src/build.ts\` so every build scans staged files for leaked keys and empty HTML before swapping into \`dist/\`.
`

/**
 * Read the project skills that fit a project.
 *
 * @param templatesDir - An mlcl `templates/` directory.
 * @param project.projectType - A `mlcl create --type` value.
 * @param project.framework - The app framework, when the project has one (`react` when unset).
 * @returns Relative skill path (`<name>/SKILL.md`) → content; empty when the tree is absent.
 * @throws {Error} When a skill directory has no {@link PROJECT_SKILL_SCOPE} entry.
 */
export function loadProjectSkills(
  templatesDir: string,
  project: { projectType: string; framework?: string | null },
): Record<string, string> {
  const root = join(templatesDir, PROJECT_SKILLS_DIR)
  if (!existsSync(root)) return {}
  const sides = projectSides(project.projectType)
  const framework = project.framework ?? 'react'
  const isStaticNode = project.projectType === 'static' && framework === 'none'
  const out: Record<string, string> = {}
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const file = join(root, entry.name, 'SKILL.md')
    if (!entry.isDirectory() || !existsSync(file)) continue
    if (RETIRED_PROJECT_SKILL_NAMES.has(entry.name)) continue
    const scope = PROJECT_SKILL_SCOPE[entry.name]
    if (!Object.hasOwn(PROJECT_SKILL_SCOPE, entry.name) || !scope)
      throw new Error(`project skill "${entry.name}" has no PROJECT_SKILL_SCOPE entry`)
    if (!scope.sides.some((side) => sides.includes(side))) continue
    if (scope.frameworks && sides.includes('app') && !scope.frameworks.includes(framework)) continue
    out[`${entry.name}/SKILL.md`] =
      isStaticNode && entry.name === 'security'
        ? STATIC_NODE_SECURITY_SKILL
        : forProjectLayout(readFileSync(file, 'utf-8'), sides)
  }
  return out
}

/** The generated catalog's skill directory (and its file, relative to the skills root). */
export const PACKAGE_CATALOG_SKILL = 'molecule-packages'
export const PACKAGE_CATALOG_SKILL_FILE = `${PACKAGE_CATALOG_SKILL}/SKILL.md`

/**
 * Frontmatter + prose for the LOCAL package catalog.
 *
 * Deliberately distinct from the sandbox's header: a scaffolded checkout is not
 * a pre-installed superset, so a package is added with `npx mlcl add … --inject`
 * and its README lives at the project's own `node_modules`. The body appended
 * after this header is the shared, registry-derived catalog.
 */
export const LOCAL_PACKAGE_CATALOG_HEADER = `---
name: molecule-packages
description: Large generated index of all @molecule/* packages. Prefer search_packages MCP or \`${CLI_COMMAND} search <topic>\` instead of reading this whole file.
---

# Available @molecule/* packages

Everything below is published on the public npm registry. Add one with
\`${CLI_COMMAND} add @molecule/<name> --inject\` to write the dependency, the bond
wiring, and any peer packages a provider needs. Trust its Quick Start and typed
exports first; read full docs with \`${CLI_COMMAND} docs @molecule/<name>\` (or
\`read_package_doc\`) only when a detail is unclear or behaves unexpectedly.

**Prefer a @molecule/* package over writing custom code.** If a package exists
for the feature, use it, unless the user named a specific library or asked for
their own version, which is their call.

`

/**
 * Which packages a project of this shape can use.
 *
 * `status-page-edge` is API-shaped (it scaffolds no app workspace), and
 * `status-page` is full-stack (it does) — the same split `create` uses to select
 * the package menus. An unknown shape gets the superset rather than a silently
 * narrowed catalog.
 *
 * @param projectType - A `mlcl create --type` value.
 * @returns The catalog stack to scope the package list to.
 */
export function catalogStackForProjectType(projectType: string): CatalogStack {
  switch (projectType) {
    case 'api':
    case 'status-page-edge':
      return 'api'
    case 'app':
    case 'static':
      return 'app'
    default:
      return 'full-stack'
  }
}

/**
 * Read the canonical shared skills.
 *
 * The same files molecule-dev's sandbox scaffold reads; the walk rules (reserved
 * corpora, `SKILL.md` required) live here so both surfaces list one set.
 *
 * @param templatesDir - An mlcl `templates/` directory.
 * @returns Relative skill path (`<name>/SKILL.md`) → authored content. Empty when
 *   the templates tree is absent (a standalone package checkout), which callers
 *   treat like the other template loaders: still succeed, just without them.
 */
export function loadSharedSkills(templatesDir: string): Record<string, string> {
  const root = join(templatesDir, '.agents', 'skills')
  if (!existsSync(root)) return {}
  const out: Record<string, string> = {}
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    if (RESERVED_SKILL_DIRS.has(entry.name)) continue
    const file = join(root, entry.name, 'SKILL.md')
    if (!existsSync(file)) continue
    out[`${entry.name}/SKILL.md`] = readFileSync(file, 'utf-8')
  }
  return out
}

/**
 * Read the host-only skills (`templates/host-skills/<name>/SKILL.md`): start a
 * new app with Molecule, and extend a project with packages. `mlcl setup`
 * installs them into a user's agents; scaffolded projects do not receive them.
 *
 * @param templatesDir - An mlcl `templates/` directory.
 * @returns Relative skill path (`<name>/SKILL.md`) → content; empty when absent.
 */
export function loadHostSkills(templatesDir: string): Record<string, string> {
  const root = join(templatesDir, 'host-skills')
  if (!existsSync(root)) return {}
  const out: Record<string, string> = {}
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const file = join(root, entry.name, 'SKILL.md')
    if (entry.isDirectory() && existsSync(file))
      out[`${entry.name}/SKILL.md`] = readFileSync(file, 'utf-8')
  }
  return out
}

/**
 * Read the explicit-invocation command skills (`templates/command-skills/<name>/SKILL.md`),
 * such as `molecule-upgrade`. These carry `disable-model-invocation: true`, so they add zero
 * automatic turns on ordinary prompts and are installed for every harness by `mlcl setup` as
 * well as written into every project scaffolded by `mlcl create`.
 *
 * @param templatesDir - An mlcl `templates/` directory.
 * @returns Relative skill path (`<name>/SKILL.md`) → content; empty when absent.
 */
export function loadCommandSkills(templatesDir: string): Record<string, string> {
  const root = join(templatesDir, COMMAND_SKILLS_DIR)
  if (!existsSync(root)) return {}
  const out: Record<string, string> = {}
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const file = join(root, entry.name, 'SKILL.md')
    if (entry.isDirectory() && existsSync(file))
      out[`${entry.name}/SKILL.md`] = readFileSync(file, 'utf-8')
  }
  return out
}

/**
 * The skills earlier versions of `mlcl setup` installed and this one never does: the shared
 * workflow skills (`capability-first`), which come with each scaffolded project now. Setup removes
 * an unedited copy of each.
 *
 * @param templatesDir - An mlcl `templates/` directory.
 * @returns Relative skill path (`<name>/SKILL.md`) → the content setup installed.
 */
export function loadRetiredSetupSkills(templatesDir: string): Record<string, string> {
  return loadSharedSkills(templatesDir)
}

/**
 * Every skill `mlcl setup` installs, for an agent it writes no instructions for: the host-only ones. The shared workflow
 * skills are left out: every Molecule project receives them in its own
 * `.agents/skills`, and outside one they point at a capability map and
 * `src/bonds/` files that do not exist, while `extend-with-packages` already
 * says to search before writing a capability. Installed machine-wide, both
 * matched every request, and Codex opened the two of them before answering.
 * The package catalog is left out too: it is scoped to one project's stack,
 * and the MCP `search_packages` tool answers the same question for any project.
 *
 * @param templatesDir - An mlcl `templates/` directory.
 * @returns Relative skill path (`<name>/SKILL.md`) → content.
 */
export function loadSetupSkills(templatesDir: string): Record<string, string> {
  return loadHostSkills(templatesDir)
}

/**
 * Render the local `molecule-packages` skill: the local header plus the
 * framework-scoped catalog body.
 *
 * @param opts.registry - The parsed registry (the catalog's only source).
 * @param opts.projectType - A `mlcl create --type` value.
 * @param opts.framework - The app framework, when the project has one. An
 *   api-only catalog is framework-agnostic; `express` names the API framework
 *   `mlcl create` scaffolds so the title stays truthful.
 * @returns The complete SKILL.md content.
 */
export function renderLocalPackageCatalog(opts: {
  registry: Registry
  projectType: string
  framework?: string | null
}): string {
  const stack = catalogStackForProjectType(opts.projectType)
  const framework = opts.framework ?? (stack === 'api' ? 'express' : 'react')
  return (
    LOCAL_PACKAGE_CATALOG_HEADER +
    buildCatalog({ registry: opts.registry, framework, stack }) +
    '\n'
  )
}

/**
 * Every skill file a scaffolded project receives, keyed relative to
 * `.agents/skills`: the shared skills, the project skills that fit its shape, and
 * the package catalog.
 *
 * The generated catalog is assigned after the shared skills so that a canonical
 * directory of the same name can never shadow it — the catalog has exactly one
 * producer.
 *
 * @param opts.templatesDir - An mlcl `templates/` directory.
 * @param opts.registry - The parsed registry.
 * @param opts.projectType - A `mlcl create --type` value.
 * @param opts.framework - The app framework, when the project has one.
 * @returns Relative path → file content.
 */
export function buildLocalAgentSkillFiles(opts: {
  templatesDir: string
  registry: Registry
  projectType: string
  framework?: string | null
}): Record<string, string> {
  const files = {
    ...loadSharedSkills(opts.templatesDir),
    ...loadCommandSkills(opts.templatesDir),
    ...loadProjectSkills(opts.templatesDir, opts),
  }
  files[PACKAGE_CATALOG_SKILL_FILE] = renderLocalPackageCatalog(opts)
  return files
}

/**
 * The "Skills" section of a project's AGENTS.md: one compact directory convention
 * plus the sorted list of skill names on disk (including any user-added skills).
 *
 * @param projectRoot - Absolute path to the project root.
 * @returns The Markdown section, or an empty string when the project has no skills.
 */
export function renderSkillIndex(projectRoot: string): string {
  const root = join(projectRoot, AGENT_SKILLS_DIR)
  if (!existsSync(root)) return ''
  const names: string[] = []
  for (const name of readdirSync(root).sort()) {
    if (RESERVED_SKILL_DIRS.has(name)) continue
    const file = join(root, name, 'SKILL.md')
    if (!existsSync(file)) continue
    names.push(`\`${name}\``)
  }
  if (names.length === 0) return ''
  return ['## Skills', '', `\`${AGENT_SKILLS_DIR}/<name>/SKILL.md\`: ${names.join(', ')}.`].join(
    '\n',
  )
}

/** What a write touched, and what it left alone. */
export interface AgentSkillWriteResult {
  /** Project-relative paths created by this call. */
  written: string[]
  /** Project-relative paths that already existed and were kept verbatim. */
  skipped: string[]
}

/**
 * Write the skill files into `<projectRoot>/.agents/skills/`.
 *
 * Non-destructive by construction: each file is created with the exclusive
 * (`wx`) flag, so an existing skill — user-written, or edited after an earlier
 * scaffold — is left untouched instead of being overwritten. Same policy
 * `ensureAgentsMd` applies to `AGENTS.md`.
 *
 * @param projectRoot - Absolute path to the project root.
 * @param files - Relative skill path → content (see {@link buildLocalAgentSkillFiles}).
 * @returns The paths written and skipped.
 */
export async function writeAgentSkillFiles(
  projectRoot: string,
  files: Record<string, string>,
): Promise<AgentSkillWriteResult> {
  const written: string[] = []
  const skipped: string[] = []
  // A regular FILE named `.agents` is a broken project state, not a delivery
  // target: writing under it would throw ENOTDIR and fail the whole scaffold.
  // Guidance never blocks a build, so report every file as skipped instead.
  const agentsRoot = join(projectRoot, '.agents')
  if (existsSync(agentsRoot) && !statSync(agentsRoot).isDirectory()) {
    return { written, skipped: Object.keys(files).map((rel) => join(AGENT_SKILLS_DIR, rel)) }
  }
  for (const [relativePath, content] of Object.entries(files)) {
    const target = join(projectRoot, AGENT_SKILLS_DIR, ...relativePath.split('/'))
    await mkdir(dirname(target), { recursive: true })
    try {
      await writeFile(target, content, { flag: 'wx' })
      written.push(join(AGENT_SKILLS_DIR, relativePath))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      skipped.push(join(AGENT_SKILLS_DIR, relativePath))
    }
  }
  return { written, skipped }
}

/**
 * Point `.claude` at `.agents` so harnesses that discover skills from
 * `.claude/skills` see the delivered ones — the same link the molecule-dev
 * sandbox scaffold creates.
 *
 * Never touches a `.claude` the user already has. A platform that refuses
 * symlinks (Windows without developer mode) is not an error: the skills remain
 * at the canonical `.agents/skills` path.
 *
 * @param projectRoot - Absolute path to the project root.
 * @returns `linked` when the link was created, `present` when `.claude` already
 *   exists, `unavailable` when the platform refused it.
 */
export async function ensureClaudeSkillsLink(
  projectRoot: string,
): Promise<'linked' | 'present' | 'unavailable'> {
  const linkPath = join(projectRoot, '.claude')
  if (existsSync(linkPath)) return 'present'
  // Only a real directory is worth pointing at (see writeAgentSkillFiles: a
  // regular file named `.agents` is skipped, never linked).
  const agentsRoot = join(projectRoot, '.agents')
  if (!existsSync(agentsRoot) || !statSync(agentsRoot).isDirectory()) return 'unavailable'
  try {
    await symlink('.agents', linkPath, 'dir')
    return 'linked'
  } catch (_error) {
    // Intentional noop: the canonical `.agents/skills` delivery already
    // succeeded; a refused link must not fail the scaffold.
    return 'unavailable'
  }
}
