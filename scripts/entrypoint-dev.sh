#!/bin/sh

# Load environment variables from .env file
if [ -f .env ]; then
    export $(grep '^NODE_ENV=' .env | xargs)
fi

# Track the last successful install inside the container's dependency volume.
INSTALL_STAMP=node_modules/.wapy-install-complete
if [ ! -x node_modules/.bin/next ] || [ ! -f "$INSTALL_STAMP" ] ||
   [ package.json -nt "$INSTALL_STAMP" ] || [ package-lock.json -nt "$INSTALL_STAMP" ]; then
    echo "Installing dependencies..."
    npm ci --force --include=optional || exit "$?"
    touch "$INSTALL_STAMP" || exit "$?"
fi

npm run migrate || exit "$?"

# Run different commands based on NODE_ENV
if [ "$NODE_ENV" = "production" ]; then
    echo "Running in production mode..."
    npm run build
    npm start
else
    echo "Running in development mode..."
    npm run dev
fi
