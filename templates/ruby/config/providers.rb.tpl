# frozen_string_literal: true

require 'molecule/providers'

manifest = JSON.parse(File.read(Application.root.join('molecule.ruby.json')))
packages = manifest.fetch('injected')
Molecule::Providers.install(packages)
connection = if packages.include?('@molecule/api-database-postgresql')
               ENV.fetch('DATABASE_URL')
             else
               { adapter: 'sqlite3', database: Application.root.join("#{Rails.env}.sqlite3").to_s }
             end
database = Molecule::Database.new(connection)
database.prepare
Molecule::Bond.bond(:database, database)
secret = ENV.fetch('JWT_SECRET') { Application.config.secret_key_base }
tokens = Molecule::Tokens.new(secret:, private_key: ENV.fetch('JWT_PRIVATE_KEY', nil),
                              lifetime: ENV.fetch('JWT_EXPIRES_TIME', 604_800))
Molecule::Bond.bond(:jwt, tokens)
Molecule::Bond.bond(:password, Molecule::Passwords.new)
Molecule::Bond.bond(:limiter, ActiveSupport::Cache::MemoryStore.new)
Molecule::Bond.bond(:realtime, Molecule::Presence.new) if packages.include?('@molecule/api-realtime-ws')
