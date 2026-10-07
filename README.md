# Pharma_Net

1. Project Objective
Build the real backend API for Pharma_Net a pharmacy and healthcare platform connecting:
Patients
Pharmacies
Pharmacy Admins
Pharmacists
Super Admin
     2. Technology Stack
Use exactly:
NestJS
TypeScript
Fastify
Better Auth
Prisma ORM
PostgreSQL
Docker for continerize
Nginx for load balance
Redis for temporary database
REST API
Google map for real time location drug
Websocket for real time communication
Environment variables

3. Important Authentication Requirement
Better Auth is responsible for:
Registration
Login
Logout
Sessions
Password hashing
Password management
Session validation
Account management
The NestJS backend should integrate with Better Auth while NestJS controllers/services handle application-specific authorization and business logic.
Architecture:
Next.js
   ↓
Better Auth / Auth endpoints
   ↓
NestJS
   ↓
Authorization
   ↓
Prisma
   ↓
PostgreSQL
4. User Roles   
Create exactly these application roles:
PATIENT
PHARMACY_ADMIN
PHARMACIST
SUPER_ADMIN
Do not allow public registration for:
PHARMACIST
SUPER_ADMIN
Public registration is allowed only for:
PATIENT
PHARMACY
A Pharmacy Admin is created as part of pharmacy registration.
Pharmacists are created by the Pharmacy Admin.
Super Admin accounts are created manually/administratively.
5. Backend Architecture
Use this structure:




backend/
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
│
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   │
│   ├── auth/
│   │   ├── auth.module.ts
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── auth.guard.ts
│   │   ├── roles.guard.ts
│   │   └── decorators/
│   │       ├── current-user.decorator.ts
│   │       └── roles.decorator.ts
│   │
│   ├── users/
│   │   ├── users.module.ts
│   │   ├── users.controller.ts
│   │   ├── users.service.ts
│   │   └── dto/
│   │
│   ├── patients/
│   │   ├── patients.module.ts
│   │   ├── patients.controller.ts
│   │   ├── patients.service.ts
│   │   └── dto/
│   │
│   ├── pharmacies/
│   │   ├── pharmacies.module.ts
│   │   ├── pharmacies.controller.ts
│   │   ├── pharmacies.service.ts
│   │   └── dto/
│   │
│   ├── pharmacists/
│   │   ├── pharmacists.module.ts
│   │   ├── pharmacists.controller.ts
│   │   ├── pharmacists.service.ts
│   │   └── dto/
│   │
│   ├── medicines/
│   │   ├── medicines.module.ts
│   │   ├── medicines.controller.ts
│   │   ├── medicines.service.ts
│   │   └── dto/
│   │
│   ├── inventory/
│   │   ├── inventory.module.ts
│   │   ├── inventory.controller.ts
│   │   ├── inventory.service.ts
│   │   └── dto/
│   │
│   ├── prescriptions/
│   │   ├── prescriptions.module.ts
│   │   ├── prescriptions.controller.ts
│   │   ├── prescriptions.service.ts
│   │   └── dto/
│   │
│   ├── orders/
│   │   ├── orders.module.ts
│   │   ├── orders.controller.ts
│   │   ├── orders.service.ts
│   │   └── dto/
│   │
│   ├── reminders/
│   │   ├── reminders.module.ts
│   │   ├── reminders.controller.ts
│   │   ├── reminders.service.ts
│   │   └── dto/
│   │
│   ├── messages/
│   │   ├── messages.module.ts
│   │   ├── messages.controller.ts
│   │   ├── messages.service.ts
│   │   └── dto/
│   │
│   ├── approvals/
│   │   ├── approvals.module.ts
│   │   ├── approvals.controller.ts
│   │   ├── approvals.service.ts
│   │   └── dto/
│   │
│   ├── notifications/
│   │   ├── notifications.module.ts
│   │   ├── notifications.controller.ts
│   │   ├── notifications.service.ts
│   │   └── dto/
│   │
│   ├── dashboard/
│   │   ├── dashboard.module.ts
│   │   ├── dashboard.controller.ts
│   │   └── dashboard.service.ts
│   │
│   ├── prisma/
│   │   ├── prisma.module.ts
│   │   └── prisma.service.ts
│   │
│   ├── common/
│   │   ├── decorators/
│   │   ├── guards/
│   │   ├── filters/
│   │   ├── interceptors/
│   │   ├── pipes/
│   │   └── constants/
│   │
│   └── config/
│       └── configuration.ts
│
├── .env
├── .env.example
├── Dockerfile
├── docker-compose.yml
├── package.json
└── tsconfig.json



7. Core Database Models
Implement at minimum:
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
Use proper relations and foreign keys.
8. User Model
User must contain:
firstName
lastName
email
phoneNumber
password/account relation through Better Auth
role
isActive
createdAt
updatedAt
Role:
enum UserRole {
  PATIENT
  PHARMACY_ADMIN
  PHARMACIST
  SUPER_ADMIN
}
9. Patient
Patient profile should support:
region
cityZone
subCity
woreda
streetAddress
landmark
A patient belongs to exactly one user account.
Patients can:
Search pharmacies
Search medicines
View medicine details
Upload prescriptions
Add medicines to cart
Create orders
Track orders
Manage reminders
Message pharmacists
Manage profile
10. Pharmacy
Pharmacy must contain:
name
logo
licenseNumber
tin
email
phone
region
cityZone
subCity
woreda
streetAddress
landmark
latitude
longitude
openingTime
closingTime
daysOfOperation
pharmacyType
deliveryAvailable
paymentMethods
status
rejectionReason
createdAt
updatedAt
Pharmacy status:
enum PharmacyStatus {
  PENDING
  APPROVED
  REJECTED
  SUSPENDED
  ACTIVE
}
A pharmacy has exactly one Pharmacy Admin.
A pharmacy can have multiple pharmacists.
11. Pharmacy Admin
Pharmacy Admin can only access their own pharmacy.
They can:
View/update pharmacy profile
Manage inventory
Manage orders
Review prescriptions
Create pharmacists
Activate/deactivate pharmacists
Approve medicines submitted by pharmacists
Communicate with patients
They MUST NOT:
Access another pharmacy
Approve their own pharmacy
Create Super Admins
Publicly register pharmacists
13. Pharmacist
Pharmacists belong to exactly one pharmacy.
They are created by Pharmacy Admin.
A pharmacist can:
Review prescriptions
Process orders
Add medicines
Edit medicines
Manage inventory
Add notes
Request prescription clarification
Reject prescriptions
Communicate with patients
A pharmacist MUST only access data belonging to their assigned pharmacy.

14. Medicine
Medicine model:
name
brandName
genericName
category
strength

dosageForm
packageSize
manufacturer
description
educationalUsage
safetyWarnings
sideEffects
price
stockQuantity
reorderThreshold
expirationDate
batchNumber
prescriptionRequired
pharmacyId
approvalStatus
active
createdBy
createdAt
updatedAt
Dosage forms:
TABLET
CAPSULE
SYRUP
CREAM
OINTMENT
DROPS
INJECTION
Medicine approval workflow:
Pharmacist
    ↓
Add Medicine
    ↓
PENDING
    ↓
Pharmacy Admin Review
    ↓
APPROVED
    ↓
Visible to Patients
Normal medicine inventory changes do NOT require Super Admin approval.
15. Inventory
Inventory must be associated with a pharmacy and medicine.
Support:
GET inventory
GET inventory/:id
POST inventory
PATCH inventory/:id
DELETE inventory/:id
PATCH inventory/:id/stock
Support:
Quantity
Reorder threshold
Batch number
Expiration date
Stock status
Stock status:
IN_STOCK
LOW_STOCK
OUT_OF_STOCK
EXPIRED
INACTIVE
Never allow a pharmacist to modify another pharmacy's inventory.
16. Pharmacy Finder API
Support query parameters:
search
region
cityZone
subCity
openNow
delivery
medicineAvailable
pharmacyType
minRating
page
limit
Return:
pharmacy information
location
operating hours
delivery availability
medicine availability
rating
Pagination

➕ integrate a real map provider.

17. Medicine Search API
Support:
search
category
pharmacyId
availability
prescriptionRequired
minPrice
maxPrice
sort
page
limit
Only active and approved medicines should be publicly visible.
Patients must not see:
PENDING
REJECTED
INACTIVE
medicines.
18. Prescription
Prescription model:
patientId
pharmacyId nullable
fileUrl
notes
status
reviewNotes
reviewedBy
reviewedAt
createdAt
updatedAt
Prescription status:
UPLOADING
PENDING_REVIEW
UNDER_REVIEW
VERIFIED
REJECTED
CLARIFICATION_REQUIRED
Implement:
POST /prescriptions
GET /prescriptions
GET /prescriptions/:id
PATCH /prescriptions/:id/review
POST /prescriptions/:id/approve
POST /prescriptions/:id/reject
POST /prescriptions/:id/request-clarification
Patients can create/view their own prescriptions.
Pharmacists can review prescriptions belonging to their pharmacy.
Pharmacy Admin can view prescriptions for their pharmacy.
Super Admin does not perform normal prescription verification.
19. Prescription Review
A review should store:
prescriptionId
pharmacistId
status
notes
reason
createdAt
Rejecting a prescription requires a reason.
Requesting clarification requires a message/reason. 
20. Orders
Order model:
patientId
pharmacyId
prescriptionId nullable
status
deliveryMethod
deliveryAddress
paymentMethod
subtotal
deliveryFee
total
estimatedDelivery
createdAt
updatedAt
Order status:
PLACED
PRESCRIPTION_VERIFIED
PREPARING
READY
OUT_FOR_DELIVERY
DELIVERED
CANCELLED
Order flow:
PLACED
↓
PRESCRIPTION_VERIFIED
 ↓
PREPARING
 ↓
READY
 ↓
OUT_FOR_DELIVERY
 ↓
DELIVERED
Patients can only access their own orders.
Pharmacy staff can only access orders for their pharmacy.
21. Cart
Validate:
Medicine exists
Medicine is active
Medicine is approved
Medicine is in stock
Quantity is valid
Medicine belongs to an active pharmacy
Do not allow ordering more than available stock.
22. Checkout
Checkout must:
Validate cart
Validate medicines
Validate stock
Validate pharmacy
Validate prescription requirements
Calculate subtotal
Calculate delivery fee if applicable
Create order
Create order items
Reduce/reserve stock appropriately
Clear cart
Payment is DEMO ONLY.
Supported payment methods:
CASH_ON_DELIVERY
MOBILE_MONEY_DEMO
CARD_DEMO
PHARMACY_PICKUP
Never connect to a real payment provider.
23. Reminders
Reminder fields:
medicine
dosage
frequency
time
startDate
endDate
status
Voice reminders are not required on the backend.
24. Messaging
Messaging is between:
Patient ↔ Pharmacist
Message fields:
conversationId
senderId
content
attachmentUrl nullable
readAt nullable
createdAt

implement WebSockets.
Use normal REST APIs.
25. Notifications

Notifications should be generated for important events such as:
Pharmacy approved
Pharmacy rejected
Pharmacy suspended
Patient approved
Patient rejected
Prescription verified
Prescription rejected
Prescription clarification requested
Order status changed
Medicine approved
New message

26. Super Admin
Super Admin is platform-wide.
Can:
View all patients
View all pharmacies
View all pharmacists
Approve pharmacies
Reject pharmacies
Suspend pharmacies
Activate pharmacies
View approvals
View activity
View platform statistics
Manage settings
Rejecting a pharmacy requires:reason
27. Dashboard APIs
Create optimized dashboard endpoints instead of forcing the frontend to make dozens of requests.
Patient:
GET /dashboard/patient
Return:
account status
recent prescriptions
active orders
reminders
nearby pharmacies
quick statistics
Pharmacy Admin:
GET /dashboard/pharmacy
Return:
total medicines
available stock
low stock
out of stock
pending prescriptions
pending orders
pending pharmacist approvals
sales placeholder/statistics
recent orders
Pharmacist:
GET /dashboard/pharmacist
Return:
prescriptions awaiting review
orders awaiting processing
medicines awaiting approval
patient messages
Super Admin:
GET /dashboard/admin
Return:
total patients
pending patients
total pharmacies
pending pharmacies
approved pharmacies
suspended pharmacies
total pharmacists
pending approvals
platform activity
28. Authorization
Implement proper server-side authorization.
Do NOT trust frontend role checks.
Every protected endpoint must verify:
User is authenticated
User is active
User has required role
User owns or has access to requested resource
Pharmacy-scoped users belong to the resource's pharmacy
Example:
PATIENT
→ own profile
→ own prescriptions
→ own cart
→ own orders
→ own reminders
→ own conversations

PHARMACY_ADMIN
→ own pharmacy only

PHARMACIST
→ assigned pharmacy only

SUPER_ADMIN
→ platform-wide
29. Role Guards
Create reusable decorators:
@Roles(UserRole.SUPER_ADMIN)
@Roles(UserRole.PHARMACY_ADMIN)
@Roles(UserRole.PHARMACIST)
@Roles(UserRole.PATIENT)
Support multiple roles when required:
@Roles(UserRole.PHARMACY_ADMIN, UserRole.PHARMACIST)
Use a NestJS guard to enforce roles.
30. DTO Validation
Every incoming request must be validated.
Use DTOs such as:
CreatePatientDto
CreatePharmacyDto
UpdatePharmacyDto
CreatePharmacistDto
CreateMedicineDto
UpdateMedicineDto
UpdateStockDto
CreatePrescriptionDto
ReviewPrescriptionDto
CreateOrderDto
UpdateOrderStatusDto
CreateReminderDto
CreateMessageDto
Reject:
Unknown fields
Invalid IDs
Invalid enum values
Invalid email
Invalid dates
Negative prices
Negative stock
Invalid quantities
31. API Response Format
Use a consistent response structure.
Success:
{
  "success": true,
  "data": {},
  "message": "Operation successful"
}
Paginated response:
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
Error:
{
  "success": false,
  "message": "Resource not found",
  "error": "NOT_FOUND"
}
Do not expose internal database errors or stack traces.
32. Environment Variables
Create:
.env.example
with:
NODE_ENV=development
PORT=3000

DATABASE_URL=

BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000

FRONTEND_URL=http://localhost:3001

Never commit .env.
34. Prisma Seed
Create realistic fictional seed data.
Include:
Multiple patients
Multiple pharmacies
Multiple pharmacy admins
Multiple pharmacists
Multiple medicines
Multiple prescriptions
Multiple orders
Multiple reminders
Multiple conversations
Multiple notifications
Approval requests
Create development/demo accounts for every role.
Clearly mark them as development accounts.
Do not use real people's medical information.

35. File Uploads
Prescription upload must be designed as a real backend feature.
Create an abstraction such as:
StorageService
Do not tightly couple prescription logic to a specific storage provider.
For initial development, local storage may be used.
The architecture must allow later replacement with:
S3
Cloudinary
Supabase Storage
without changing prescription business logic.
Never store large binary files directly inside PostgreSQL.

37. Business Rules
Implement these rules strictly.
Pharmacy
New pharmacy
→ PENDING
Only Super Admin can approve.
PENDING → APPROVED
PENDING → REJECTED
APPROVED → SUSPENDED
SUSPENDED → ACTIVE
Medicine
Pharmacist creates medicine
→ PENDING
→ Pharmacy Admin reviews
→ APPROVED
→ visible to patients
Prescription
Patient uploads
→ PENDING_REVIEW
→ Pharmacist reviews
→ VERIFIED / REJECTED / CLARIFICATION_REQUIRED
Order
PLACED
→ PRESCRIPTION_VERIFIED
→ PREPARING
→ READY
→ OUT_FOR_DELIVERY
→ DELIVERED

42. Security
Implement:
Input validation
Role authorization
Resource ownership checks
Secure Better Auth sessions
CORS configuration
Safe error responses
Environment variables for secrets
No passwords in API responses
No sensitive authentication data in logs

43. Frontend Compatibility
The frontend currently uses service abstractions such as:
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
The real API must map cleanly to these services.
The frontend should only need to replace:
mock implementation
with:
REST API implementation
The frontend page structure and components should NOT need to be redesigned.
44. API Endpoint Summary
Implement at minimum:
AUTH
POST   /api/auth/login
POST   /api/auth/logout
GET    /api/auth/me

PATIENT
GET    /api/patients/me
PATCH  /api/patients/me

PHARMACIES
POST   /api/pharmacies/register
GET    /api/pharmacies
GET    /api/pharmacies/:id
PATCH  /api/pharmacies/:id

MEDICINES
GET    /api/medicines
GET    /api/medicines/:id

INVENTORY
GET    /api/inventory
GET    /api/inventory/:id
POST   /api/inventory
PATCH  /api/inventory/:id
DELETE /api/inventory/:id
PATCH  /api/inventory/:id/stock

PRESCRIPTIONS
POST   /api/prescriptions
GET    /api/prescriptions
GET    /api/prescriptions/:id
PATCH  /api/prescriptions/:id/review
POST   /api/prescriptions/:id/approve
POST   /api/prescriptions/:id/reject
POST   /api/prescriptions/:id/request-clarification

ORDERS
POST   /api/orders
GET    /api/orders
GET    /api/orders/:id
PATCH  /api/orders/:id/status
POST   /api/orders/:id/cancel

CART
GET    /api/cart
POST   /api/cart/items
PATCH  /api/cart/items/:id
DELETE /api/cart/items/:id
DELETE /api/cart

PHARMACISTS
GET    /api/pharmacists
GET    /api/pharmacists/:id
POST   /api/pharmacies/:pharmacyId/pharmacists
PATCH  /api/pharmacists/:id
PATCH  /api/pharmacists/:id/activate
PATCH  /api/pharmacists/:id/deactivate

REMINDERS
GET    /api/reminders
POST   /api/reminders
PATCH  /api/reminders/:id
DELETE /api/reminders/:id
POST   /api/reminders/:id/taken
POST   /api/reminders/:id/missed
POST   /api/reminders/:id/snooze

MESSAGES
GET    /api/conversations
POST   /api/conversations
GET    /api/conversations/:id
GET    /api/conversations/:id/messages
POST   /api/conversations/:id/messages

NOTIFICATIONS
GET    /api/notifications
PATCH  /api/notifications/:id/read
PATCH  /api/notifications/read-all

DASHBOARDS
GET    /api/dashboard/patient
GET    /api/dashboard/pharmacy
GET    /api/dashboard/pharmacist
GET    /api/dashboard/admin

ADMIN
GET    /api/admin/pharmacies
GET    /api/admin/pharmacies/:id
PATCH  /api/admin/pharmacies/:id/approve
PATCH  /api/admin/pharmacies/:id/reject
PATCH  /api/admin/pharmacies/:id/suspend
PATCH  /api/admin/pharmacies/:id/activate
GET    /api/admin/patients
GET    /api/admin/patients/:id
GET    /api/admin/pharmacists
GET    /api/admin/approvals
GET    /api/admin/activity

SYSTEM
GET    /api/health
46. Search and Filtering
Do filtering at the database/service layer.
Do NOT load the entire database into memory.
Use Prisma queries for:
search
filter
sort
pagination

47. Error Handling
Implement consistent HTTP status codes:
400 Bad Request
401 Unauthorized
403 Forbidden
404 Not Found
409 Conflict
422 Unprocessable Entity
500 Internal Server Error

48. Development Commands
The generated project must support:
npm install

npx prisma generate

npx prisma migrate dev

npx prisma db seed

npm run start:dev
Production:
npm run build
npm run start:prod

49. Docker
Make the backend Docker-ready.
Use:
Dockerfile
docker-compose.yml
Development architecture:
NestJS
   ↓
PostgreSQL
Do not add unnecessary containers.
50. Testing
At minimum, verify:
Authentication
Login works
Logout works
Current user works
Unauthorized requests fail
Role restrictions work
Pharmacy
Registration works
Pharmacy starts PENDING
Super Admin approval works
Rejection requires reason
Suspension works
Medicine
Pharmacist creates medicine
Medicine starts PENDING
Pharmacy Admin approves
Approved medicine becomes visible
Prescription
Patient uploads
Pharmacist reviews
Approve/reject/clarification works
Correct pharmacy isolation is enforced
Orders
Cart works
Checkout works
Stock validation works
Order status transitions work
Patient can track own order
Authorization
Test that:
Patient cannot access admin endpoints
Pharmacist cannot access another pharmacy
Pharmacy Admin cannot access another pharmacy
Patient cannot modify another patient's data
51. Final Acceptance Criteria
The backend is complete only when:
NestJS starts successfully
Fastify is used
Better Auth is integrated
Prisma works
PostgreSQL works
Database migrations work
Seed data works
Swagger works
Authentication works
Authorization works
All four roles work
Pharmacy registration works
Pharmacy approval works
Pharmacy rejection works
Pharmacy suspension works
Pharmacist management works
Medicine management works
Inventory works
Prescription workflow works
Cart works
Checkout works
Orders work
Order status transitions work
Reminders work
Messaging REST APIs work
Notifications work
Dashboard APIs work
Activity logging works
Pagination works
Filtering works
Search works
Resource ownership is enforced
Cross-pharmacy access is prevented
No passwords/secrets are exposed
No real payment integration exists
No real medical diagnosis exists
No real AI is required
No real GPS/map integration is required
No WebSockets are required
Backend is ready for the existing Next.js frontend
52. Critical Implementation Rule
Do NOT invent different roles.
Do NOT put business logic inside controllers.
Use:
Controller
   ↓
Service
   ↓
Prisma
   ↓
PostgreSQL
For protected resources:
Request
   ↓
Better Auth Session
   ↓
Authentication Guard
   ↓
Role Guard
   ↓
Ownership / Pharmacy Scope Check
   ↓
Controller
   ↓
Service
   ↓
Prisma
The backend must be a real production-oriented API.
Before finishing:
npm run build
npx prisma validate
npx prisma generate
must succeed with zero TypeScript/build errors.


