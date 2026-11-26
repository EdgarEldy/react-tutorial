# Multi-stage Dockerfile for the React frontend.
#
# WHY multi-stage?
# A single-stage build that includes Node.js, npm and all devDependencies in
# the final image would produce an image of 1+ GB. Multi-stage builds let us
# use a heavy builder image for the compile step and then copy only the output
# into a tiny nginx image.
#
# Stage 1 (builder): Node 20 Alpine -- installs dependencies, runs tsc + vite build
# Stage 2 (runtime): nginx Alpine  -- serves the compiled dist/ folder
#
# The final image is ~25 MB instead of ~1 GB.

# ---------------------------------------------------------------------------
# Stage 1: Build
# ---------------------------------------------------------------------------
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files first and install dependencies before copying source code.
# Docker layer caching: if package.json and package-lock.json have not changed,
# the `npm ci` layer is reused on the next build, saving ~30 seconds.
COPY package.json package-lock.json ./

# `npm ci` installs from package-lock.json exactly (same as CI).
# `--ignore-scripts` skips post-install scripts for a faster, safer build.
RUN npm ci --ignore-scripts

# Copy the rest of the source code (excluding .dockerignore entries).
COPY . .

# Build the production bundle. tsc type-checks first, then vite bundles.
# Output is written to /app/dist/
RUN npm run build

# ---------------------------------------------------------------------------
# Stage 2: Serve
# ---------------------------------------------------------------------------
FROM nginx:alpine AS runtime

# Copy the compiled assets from the builder stage.
COPY --from=builder /app/dist /usr/share/nginx/html

# Replace the default nginx config with our custom one.
# The custom config adds the SPA try_files fallback and the /api/v1 proxy.
COPY nginx.conf /etc/nginx/conf.d/default.conf

# nginx listens on port 80 by default.
EXPOSE 80

# nginx starts in the foreground with daemon off so Docker can manage the process.
CMD ["nginx", "-g", "daemon off;"]
