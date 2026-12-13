# frozen_string_literal: true

require 'bundler/setup'
require 'molecule/rails'

# A minimal API-only Rails host. All provider selection lives in the manifest.
class Application < Rails::Application
  config.load_defaults 8.1
  config.api_only = true
  config.eager_load = Rails.env.production?
  config.root = File.expand_path('..', __dir__)
  config.logger = Logger.new($stderr)
  config.filter_parameters += %i[password currentPassword newPassword token authorization]
  config.secret_key_base = ENV.fetch('SECRET_KEY_BASE') do
    raise KeyError, 'Set SECRET_KEY_BASE in production' if Rails.env.production?

    File.read(root.join('.development-secret')).strip
  end
  routes.append do
    mount Molecule::Engine => '/api'
    get '/health', to: ->(_env) { [200, { 'content-type' => 'application/json' }, ['{"ok":true}']] }
  end
end

require_relative 'providers'
Application.initialize!
