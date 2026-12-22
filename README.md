# Blog Editor Application

[![CI](https://github.com/Narasimha2211/Blog-editor/actions/workflows/ci.yml/badge.svg)](https://github.com/Narasimha2211/Blog-editor/actions/workflows/ci.yml)

A full-stack blog editor with auto-save, built with React, TypeScript, Node.js/Express and MongoDB, tested with Jest, Supertest, Vitest and React Testing Library, and deployable to AWS Lambda.

## Features

- Rich text editing with TinyMCE
- Auto-save of drafts 5 seconds after the last edit
- Save as draft, publish, unpublish and delete
- Tags, with separate views for published posts and drafts
- Input validation on the API and HTML sanitization when posts are displayed
- Responsive design

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Front end | React 18, TypeScript, Vite, Tailwind CSS, React Router, TinyMCE, DOMPurify |
| API | Node.js 22, Express, MongoDB (official driver) |
| Tests | Jest + Supertest + mongodb-memory-server (API), Vitest + React Testing Library (UI) |
| CI | GitHub Actions: lint, typecheck, tests with coverage, production build |
| Deploy | AWS Lambda + API Gateway via AWS SAM (`template.yaml`) |

## Project structure

```
src/                     React front end
  components/            BlogList, BlogEditor, ViewBlog, Navbar (+ *.test.tsx)
  services/blogService.ts  API client (+ tests)
server/
  src/app.js             Express app: routes, validation, error handling
  src/validation.js      Request body validation
  src/stores/mongoStore.js  MongoDB data access
  src/db.js              MongoDB connection
  server.js              Local/server entry point
  lambda.js              AWS Lambda entry point
  tests/                 Jest unit and API integration tests
template.yaml            AWS SAM template for the API
```

## Getting started

Prerequisites: Node.js 22+ and a MongoDB database (local, Docker, or a free MongoDB Atlas cluster).

```bash
# 1. Install dependencies
npm install
cd server && npm install && cd ..

# 2. Configure the API
cp server/.env.example server/.env   # then set MONGODB_URI

# 3. Start the API (http://localhost:3001)
cd server && npm run dev

# 4. In another terminal, start the front end (http://localhost:5173)
npm run dev
```

The front end calls `http://localhost:3001/api` by default. Set `VITE_API_URL` to point at another API (see `.env.example`).

## Testing

```bash
npm test                  # front end: Vitest + React Testing Library
npm run lint && npm run typecheck
cd server && npm test     # API: Jest + Supertest against an in-memory MongoDB
```

The API tests start a real MongoDB in memory (`mongodb-memory-server`), so they need no database setup and exercise the real queries.

## API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| GET | `/api/blogs?status=draft\|published` | List blogs, most recently updated first; `status` is optional |
| GET | `/api/blogs/:id` | Get one blog |
| POST | `/api/blogs/save-draft` | Create a draft |
| POST | `/api/blogs/:id/save-draft` | Update a blog and mark it as a draft |
| POST | `/api/blogs/publish` | Create a published blog (title required) |
| POST | `/api/blogs/:id/publish` | Update a blog and publish it (title required) |
| DELETE | `/api/blogs/:id` | Delete a blog |

Request bodies accept `title` (string, max 200 characters), `content` (HTML string) and `tags` (array of up to 20 strings). Invalid input returns `400` with a list of errors; an unknown id returns `404`.

## Deploying the API to AWS Lambda

Requires the [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html) and AWS credentials.

```bash
sam build
sam deploy --guided   # prompts for MongoDbUri and CorsOrigin
```

The stack outputs `ApiUrl`. Build the front end with `VITE_API_URL=<ApiUrl>/api npm run build` and host `dist/` on any static host (for example S3 + CloudFront, Amplify, Netlify or Vercel).

## How auto-save works

The editor restarts a 5-second timer on every change to the title, content or tags. When the timer fires it saves the latest state: a new post is created on the first save, and later saves update it by id.
