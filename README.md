
# Pharma-Net Backend
____________________________
Production-oriented REST API for **Pharma_Net**, a pharmacy and healthcare platform connecting patients, pharmacies, pharmacy administrators, pharmacists, and platform administrators.

The backend is built with **NestJS + Fastify + TypeScript**, with **Better Auth** for authentication, **Prisma + PostgreSQL** for data persistence, and Redis, Docker, Nginx, Google Maps, and WebSockets planned as supporting infrastructure.

---

## Overview

Pharma-Net provides the backend services required to connect patients with pharmacies and pharmacists.

The platform supports:

- Patient registration and account management
- Pharmacy registration and approval
- Pharmacy administration
- Pharmacist management
- Medicine management and approval
- Pharmacy inventory management
- Prescription upload and review
- Shopping cart and checkout
- Order management and tracking
- Medication reminders
- Patient–pharmacist messaging
- Notifications
- Role-based dashboards
- Platform administration
- Search, filtering, sorting, and pagination
- Pharmacy and medicine discovery

The API is designed to integrate with the existing **Next.js frontend** through REST endpoints.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| **NestJS** | Backend application framework |
| **Fastify** | HTTP server adapter |
| **TypeScript** | Application language |
| **Better Auth** | Authentication and session management |
| **Prisma ORM** | Database access and ORM |
| **PostgreSQL** | Primary relational database |
| **Redis** | Temporary/cache data |
| **Docker** | Containerization |
| **Nginx** | Reverse proxy / load balancing |
| **REST API** | Frontend/backend communication |
| **WebSockets** | Real-time communication |
| **Google Maps** | Pharmacy/location services |

The project specification requires Better Auth to handle registration, login, logout, sessions, password hashing, password management, session validation, and account management. NestJS handles application-specific authorization and business logic.

---

## Architecture

```text
                    Next.js Frontend
                           │
                           ▼
                    Better Auth
                           │
                           ▼
                    NestJS + Fastify
                           │
              ┌────────────┴────────────┐
              │                         │
       Authentication              Authorization
              │                         │
              └────────────┬────────────┘
                           ▼
                     Application
                       Services
                           │
                           ▼
                        Prisma
                           │
                           ▼
                      PostgreSQL
```

Supporting infrastructure:

```text
                    Nginx
                      │
                      ▼
              NestJS / Fastify
                 │          │
                 ▼          ▼
             PostgreSQL    Redis
```

---

## User Roles

Pharma-Net uses exactly four application roles:

### Patient

Patients can:

- Search pharmacies
- Search medicines
- View medicine details
- Upload prescriptions
- Manage their cart
- Create orders
- Track orders
- Manage medication reminders
- Message pharmacists
- Manage their profile

### Pharmacy Admin

A Pharmacy Admin manages one pharmacy.

They can:

- Manage pharmacy information
- Manage inventory
- Manage orders
- Review prescriptions
- Create pharmacists
- Activate/deactivate pharmacists
- Approve medicines
- Communicate with patients

A Pharmacy Admin cannot access another pharmacy.

### Pharmacist

Pharmacists belong to exactly one pharmacy.

They can:

- Review prescriptions
- Process orders
- Create and edit medicines
- Manage inventory
- Add notes
- Request prescription clarification
- Reject prescriptions
- Communicate with patients

Pharmacists are created by Pharmacy Admins and cannot publicly register.

### Super Admin

The Super Admin has platform-wide access.

They can:

- Manage patients
- Manage pharmacies
- Manage pharmacists
- Approve pharmacies
- Reject pharmacies
- Suspend pharmacies
- Activate pharmacies
- View approvals
- View platform activity
- View platform statistics
- Manage platform settings

Public registration is available only for **Patients and Pharmacies**. Pharmacists are created by Pharmacy Admins, while Super Admin accounts are created administratively.

---

## Backend Structure

```text
Backend/
│
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
│
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   │
│   ├── auth/
│   ├── users/
│   ├── patients/
│   ├── pharmacies/
│   ├── pharmacists/
│   ├── medicines/
│   ├── inventory/
│   ├── prescriptions/
│   ├── orders/
│   ├── reminders/
│   ├── messages/
│   ├── approvals/
│   ├── notifications/
│   ├── dashboard/
│   ├── prisma/
│   ├── common/
│   └── config/
│
├── .env
├── .env.example
├── Dockerfile
├── docker-compose.yml
├── package.json
└── tsconfig.json
```

The project specification separates authentication, users, patients, pharmacies, pharmacists, medicines, inventory, prescriptions, orders, reminders, messaging, notifications, dashboards, Prisma, common infrastructure, and configuration into dedicated modules.

---

## Core Features

### Authentication

Better Auth manages:

- Registration
- Login
- Logout
- Sessions
- Password hashing
- Password management
- Account management
- Session validation

NestJS guards enforce application-level authorization.

---

### Pharmacy Management

Pharmacies go through an approval workflow:

```text
Registration
     │
     ▼
  PENDING
     │
     ├──► APPROVED
     │
     └──► REJECTED
              │
        APPROVED
              │
              ▼
         SUSPENDED
              │
              ▼
           ACTIVE
```

Only Super Admins can approve or reject pharmacies.

---

### Medicine Management

Medicines are classified as either over-the-counter or prescription-required
when registered. Registration must explicitly provide `requiresPrescription`;
do not assume an unclassified medicine is OTC.

`GET /medicine/search?query=...` returns only active OTC medicines with
available stock at approved or active pharmacies. Prescription-required
medicines are not returned from this patient catalog.

---

### Inventory

Inventory is pharmacy-specific and supports:

- Stock quantity
- Reorder threshold
- Batch number
- Expiration date
- Stock status

Stock states:

```text
IN_STOCK
LOW_STOCK
OUT_OF_STOCK
EXPIRED
INACTIVE
```

Pharmacy staff cannot modify inventory belonging to another pharmacy.

---

### Prescription Management

Prescription-required medicines are fulfilled only through prescription
requests; they cannot be included in `POST /orders`.

Workflow:

```text
Patient uploads prescription
      │
      ▼
Patient selects pharmacy
      │
      ▼
PENDING ──► ACCEPTED ──► PROCESSING
                            │
                            ▼
                    Pharmacist submits
                     itemized offer
                            │
                            ▼
                          READY
                       ┌────┴────┐
                       ▼         ▼
                   CONFIRMED  CANCELLED
                       │
                       ▼
                   COMPLETED
```

Pharmacists submit offers with `POST /prescriptions/requests/:requestId/offer`.
Patients can confirm or decline using the corresponding `/confirm` and
`/decline` endpoints. Confirming rechecks and reduces the offered stock inside
a transaction; only a confirmed request can be marked completed by the
pharmacy. Prescription request items and state are separate from regular
`Order` records.

---

### OTC Ordering

Patients create regular orders through `POST /orders`. The API validates
pharmacy availability and stock, calculates prices from pharmacy inventory,
and rejects any prescription-required item. Patients can access only their
own orders. The backend does not currently implement a cart or payment
workflow.

No real payment provider is connected.

---

## Authorization

Authorization is enforced server-side.

Every protected request must verify:

1. User is authenticated
2. User is active
3. User has the required role
4. User owns or can access the resource
5. Pharmacy-scoped users belong to the correct pharmacy

Example:

```text
Request
   │
   ▼
Better Auth Session
   │
   ▼
Authentication Guard
   │
   ▼
Role Guard
   │
   ▼
Ownership / Pharmacy Scope
   │
   ▼
Controller
   │
   ▼
Service
   │
   ▼
Prisma
   │
   ▼
PostgreSQL
```

Frontend role checks are never treated as sufficient authorization.

---

## API Response Format

### Success

```json
{
  "success": true,
  "data": {},
  "message": "Operation successful"
}
```

### Pagination

```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

### Error

```json
{
  "success": false,
  "message": "Resource not found",
  "error": "NOT_FOUND"
}
```

Internal database errors and stack traces must not be exposed through API responses.

---

## Main API Groups

```text
/api/auth
/api/patients
/api/pharmacies
/api/medicines
/api/inventory
/api/prescriptions
/api/orders
/api/cart
/api/pharmacists
/api/reminders
/api/conversations
/api/notifications
/api/dashboard
/api/admin
/api/health
```

Example endpoints:

```text
POST   /api/auth/login
POST   /api/auth/logout
GET    /api/auth/me

GET    /api/patients/me
PATCH  /api/patients/me

POST   /api/pharmacies/register
GET    /api/pharmacies
GET    /api/pharmacies/:id
PATCH  /api/pharmacies/:id

GET    /api/medicines
GET    /api/medicines/:id

GET    /api/inventory
POST   /api/inventory
PATCH  /api/inventory/:id
DELETE /api/inventory/:id

POST   /api/prescriptions
GET    /api/prescriptions
GET    /api/prescriptions/:id

POST   /api/orders
GET    /api/orders
GET    /api/orders/:id
PATCH  /api/orders/:id/status

GET    /api/cart
POST   /api/cart/items
PATCH  /api/cart/items/:id
DELETE /api/cart/items/:id

GET    /api/reminders
POST   /api/reminders

GET    /api/conversations
POST   /api/conversations

GET    /api/notifications

GET    /api/dashboard/patient
GET    /api/dashboard/pharmacy
GET    /api/dashboard/pharmacist
GET    /api/dashboard/admin

GET    /api/health
```

---

## Database

The backend uses PostgreSQL through Prisma ORM.

Core entities include:

```text
User
Account
Session
Pharmacy
PharmacistProfile
Medicine
Inventory
Prescription
PrescriptionReview
Order
OrderItem
Cart
CartItem
Reminder
Conversation
Message
ApprovalRequest
Notification
ActivityLog
```

The database uses proper relationships and foreign keys to maintain data integrity.

---

## Environment Variables

Create a local `.env` file:

```env
NODE_ENV=development
PORT=3000

DATABASE_URL=

BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000

FRONTEND_URL=http://localhost:3001
```

Never commit `.env` to Git.

Use `.env.example` for required environment variables.

---

## Installation

Clone the repository and switch to the backend branch:

```bash
git clone https://github.com/Yohannes2730/Pharma_Net.git
cd Pharma_Net
git checkout backend
cd Backend
```

Install dependencies:

```bash
npm install
```

Generate the Prisma client:

```bash
npx prisma generate
```

Validate the Prisma schema:

```bash
npx prisma validate
```

---

## Database Setup

Run migrations:

```bash
npx prisma migrate dev
```

Seed development data:

```bash
npx prisma db seed
```

The seed should contain fictional development data for:

- Patients
- Pharmacies
- Pharmacy Admins
- Pharmacists
- Medicines
- Prescriptions
- Orders
- Reminders
- Conversations
- Notifications
- Approval requests

No real medical or personal information should be used.

---

## Development

Start the development server:

```bash
npm run start:dev
```

The API runs on:

```text
http://localhost:3000
```

---

## Production

Build the application:

```bash
npm run build
```

Start production mode:

```bash
npm run start:prod
```

---

## Docker

The backend is designed to be Docker-ready.

Required files:

```text
Dockerfile
docker-compose.yml
```

Development architecture:

```text
NestJS
   │
   ▼
PostgreSQL
```

Only necessary containers should be introduced.

---

## File Uploads

Prescription uploads use a storage abstraction so the business logic is not tied to a specific provider.

The architecture can support:

- Local storage
- Amazon S3
- Cloudinary
- Supabase Storage

Large binary files should not be stored directly in PostgreSQL.

---

## Security

The backend implements:

- Request validation
- Role-based authorization
- Resource ownership checks
- Pharmacy isolation
- Secure Better Auth sessions
- CORS configuration
- Safe error responses
- Environment-based secrets
- No passwords in API responses
- No sensitive authentication information in logs

---

## Testing

Important test areas include:

### Authentication

- Login
- Logout
- Current user
- Unauthorized requests
- Role restrictions

### Pharmacy

- Registration
- Approval
- Rejection
- Suspension

### Medicine

- Creation
- Approval
- Public visibility

### Prescriptions

- Upload
- Review
- Approval
- Rejection
- Clarification
- Pharmacy isolation

### Orders

- Cart
- Checkout
- Stock validation
- Status transitions
- Order ownership

### Authorization

Verify that:

- Patients cannot access admin endpoints
- Pharmacists cannot access another pharmacy
- Pharmacy Admins cannot access another pharmacy
- Patients cannot modify another patient's data

---

## Frontend Integration

The backend is designed to integrate with the existing Next.js frontend through service abstractions:

```text
authService
pharmacyService
medicineService
prescriptionService
orderService
inventoryService
pharmacistService
userService
messageService
reminderService
approvalService
```

The frontend should be able to replace mock implementations with REST API implementations without redesigning its existing page structure and components.

---

## Development Workflow

Recommended development flow:

```text
Feature
   │
   ▼
Controller
   │
   ▼
Service
   │
   ▼
Prisma
   │
   ▼
PostgreSQL
```

For protected resources:

```text
Request
   │
   ▼
Better Auth Session
   │
   ▼
Authentication Guard
   │
   ▼
Role Guard
   │
   ▼
Ownership / Pharmacy Scope
   │
   ▼
Controller
   │
   ▼
Service
   │
   ▼
Prisma
```

Business logic should remain in services rather than controllers.

---

## Validation Before Completion

Before considering the backend complete, verify:

```bash
npm run build
npx prisma validate
npx prisma generate
```

All commands must complete successfully with **zero TypeScript/build errors**.

---

## Project Status

**Status:** 🚧 In Development

Current backend foundation:

- [x] NestJS project
- [x] TypeScript
- [x] Fastify
- [x] Git repository
- [x] Backend GitHub branch
- [ ] Better Auth integration
- [ ] Prisma schema
- [ ] PostgreSQL integration
- [ ] Role authorization
- [ ] Pharmacy management
- [ ] Medicine management
- [ ] Inventory
- [ ] Prescription workflow
- [ ] Cart and checkout
- [ ] Orders
- [ ] Reminders
- [ ] Messaging
- [ ] Notifications
- [ ] Dashboards
- [ ] Docker deployment
- [ ] Production deployment

---

## Repository

GitHub:

https://github.com/Yohannes2730/Pharma_Net

Backend branch:

```text
backend
```

---

## Important Project Rules

- Do not invent additional user roles.
- Do not put business logic inside controllers.
- Do not trust frontend authorization.
- Enforce ownership and pharmacy isolation server-side.
- Do not expose passwords or authentication secrets.
- Do not connect real payment providers.
- Do not implement medical diagnosis.
- Do not use real medical information in development data.
- Do not store large prescription files directly in PostgreSQL.
- Keep the API compatible with the existing Next.js frontend.

---

## License

This project is currently under development for educational and project purposes.
=======
<<<<<<< HEAD
<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

This project is already instrumented. Create a free account at [observe.nestjs.com](https://observe.nestjs.com), add an application, and paste the generated app key and secret into the `ObserveModule.forRoot()` call in `src/app.module.ts`.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
=======
# Pharma_Net
>>>>>>> ea999c6a2bc73c9b8bd3406b8d94107811500af4
>>>>>>> backend
