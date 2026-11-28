FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
# Security: remove default nginx config, add custom security headers
RUN rm /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Security: restrict permissions on static files
RUN chown -R nginx:nginx /usr/share/nginx/html && chmod -R 555 /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]