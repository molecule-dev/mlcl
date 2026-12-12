# frozen_string_literal: true

ENV['RAILS_ENV'] = 'test'
require_relative '../config/environment'
require 'rack/mock'

RSpec.describe 'Rails API' do
  let(:client) { Rack::MockRequest.new(Application) }

  it 'boots and serves health checks' do
    expect(client.get('http://localhost/health').status).to eq(200)
  end

  it 'exposes device routes only when the device package was injected' do
    project = JSON.parse(File.read(Application.root.join('molecule.ruby.json')))
    active = project.fetch('injected').include?('@molecule/api-resource-device')
    expect(client.get('http://localhost/api/devices').status).to eq(active ? 401 : 404)
  end

  it 'rejects unauthenticated profile requests' do
    expect(client.get('http://localhost/api/users/me').status).to eq(401)
  end
end
