FROM node:22-alpine
RUN apk add --no-cache postgresql16-client tesseract-ocr tesseract-ocr-data-eng tesseract-ocr-data-msa
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY src ./src
EXPOSE 2001
CMD ["node", "src/index.js"]
