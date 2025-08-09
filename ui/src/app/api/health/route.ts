import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'design-studio-ui',
    env: process.env.NODE_ENV,
  })
}