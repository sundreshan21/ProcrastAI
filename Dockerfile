# Stage 1: deps (Install dependencies)
FROM node:20-alpine AS deps
# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Copy package files and run clean install
COPY package.json package-lock.json ./
RUN npm ci

# Stage 2: builder (Compile Next.js app)
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Disable telemetry during the build if desired
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# Stage 3: runner (Production image)
FROM node:20-alpine AS runner
WORKDIR /app

# Set environments
ENV NODE_ENV=production
ENV PORT=8080
ENV HOSTNAME="0.0.0.0"

# Disable telemetry during runtime if desired
ENV NEXT_TELEMETRY_DISABLED=1

# Create a non-root system user for security
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy necessary files from the builder stage
COPY --from=builder /app/public ./public

# Set up the next directory with correct permissions
RUN mkdir .next && chown nextjs:nodejs .next

# Copy the build output, node_modules, and package.json
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json

# Use the non-root user
USER nextjs

# Expose port 8080 for Google Cloud Run
EXPOSE 8080

# Start the application
CMD ["npm", "start"]
