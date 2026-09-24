#!/bin/sh
set -eu
exec npx --yes --package=node@22 --package=npm@10 --call 'npm run dev'
