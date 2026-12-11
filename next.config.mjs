export default {
  outputFileTracingRoot: process.cwd(),
  outputFileTracingIncludes: {
    "/*": ["./supabase/**/*"],
  },
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  devIndicators: false,
};
