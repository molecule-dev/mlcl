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

RSpec.describe 'Injected resource routes' do
  let(:client) { Rack::MockRequest.new(Application) }

  {
    'resource-task' => 'tasks',
    'resource-address' => 'addresses',
    'resource-wiki-page' => 'pages',
    'notifications-preferences' => 'me/notification-preferences',
    'streak' => 'streaks/reading'
  }.each do |package, path|
    it "guards #{path} according to the injected packages" do
      project = JSON.parse(File.read(Application.root.join('molecule.ruby.json')))
      active = project.fetch('injected').include?("@molecule/api-#{package}")
      expect(client.get("http://localhost/api/#{path}").status).to eq(active ? 401 : 404)
    end
  end

  it 'only serves public scores with the reputation package' do
    project = JSON.parse(File.read(Application.root.join('molecule.ruby.json')))
    active = project.fetch('injected').include?('@molecule/api-reputation')
    result = client.get("http://localhost/api/users/#{SecureRandom.uuid}/reputation")
    expect(result.status).to eq(active ? 200 : 404)
    expect(JSON.parse(result.body).fetch('score')).to eq(0) if active
  end
end
