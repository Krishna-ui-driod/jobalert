/** @type {import('next').NextConfig} */

// ─── IPv4 DNS Fix ──────────────────────────────────────────────────────────────
// On some Windows networks (NAT64/DNS64 setups), Node.js picks 64:ff9b:: IPv6
// addresses that fail TLS. We patch dns.lookup to filter these out so only real
// IPv4 addresses are used for outbound HTTPS connections (e.g., Supabase).
const dns = require('dns')
const originalLookup = dns.lookup.bind(dns)

dns.lookup = function patchedLookup(hostname, options, callback) {
  if (typeof options === 'function') {
    callback = options
    options = {}
  }
  const opts = typeof options === 'number'
    ? { family: options }
    : { ...options }

  // Force IPv4 for external HTTPS calls
  opts.family = 4

  return originalLookup(hostname, opts, callback)
}
// ──────────────────────────────────────────────────────────────────────────────

const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
}

module.exports = nextConfig
