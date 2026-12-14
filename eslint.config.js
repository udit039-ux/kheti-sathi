import js from '@eslint/js'
import globals from 'globals'

export default [
  { ignores: ['frontend/**', 'node_modules/**', 'dist/**'] },
  {
    files: ['server.js', 'server/**/*.js'],
    ...js.configs.recommended,
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node },
    },
  },
]
