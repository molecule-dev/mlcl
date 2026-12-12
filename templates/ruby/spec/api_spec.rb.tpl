# frozen_string_literal: true

ENV['RAILS_ENV'] = 'test'
require_relative '../config/environment'
require 'rack/mock'

RSpec.describe 'Rails API' do
  let(:client) { Rack::MockRequest.new(Application) }

  it 'boots and serves health checks' do
    expect(client.get('http://localhost/health').status).to eq(200)
  end

  it 'rejects unauthenticated profile requests' do
    expect(client.get('http://localhost/api/users/me').status).to eq(401)
  end
end
