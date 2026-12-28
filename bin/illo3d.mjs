#!/usr/bin/env -S node --import tsx
import process from 'node:process'
import { run } from '../src/Cli/main.ts'

process.exitCode = await run(process.argv.slice(2))
