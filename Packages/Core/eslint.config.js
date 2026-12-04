// ESLint flat config for the Core package.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(js.configs.recommended, ...tseslint.configs.strict, { ignores: ['node_modules'] }, { rules: { '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_' }] } }, { files: ['Tests/**'], rules: { '@typescript-eslint/no-non-null-assertion': 'off' } });
