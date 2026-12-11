# Roles and permissions

_Generated from `firestore.rules` by `scripts/generate-rules-docs.mjs` — do not edit by hand; re-run the script after changing the rules._

**How to read this.** Each row lists the roles that the rule for that collection *mentions* for each operation. Conditions combine (for example "owner **and** the record is still pending"), so treat this as the map of who can ever act on a collection and read `firestore.rules` for the exact conditions. Anything not listed is denied by the final catch-all rule. Permissions are enforced by Firestore Security Rules, not by hiding buttons.

## Roles

| Role | Purpose |
|---|---|
| Super Administrator | Whole-platform administration, security, finance oversight, staff permissions |
| Manager | Operations: orders, production, inventory, quality, deliveries, reports |
| Sales Representative | Enquiries, orders, quotations, appointments |
| Tailor | Assigned production orders and tasks, fittings, measurements needed for jobs |
| Finance Officer | Payments, expenses, refunds, financial reports |
| Institute Administrator | Students, admissions, courses, instructors, academic records |
| Instructor | Assigned courses, materials, assignments, attendance, grading |
| Customer / Student | Their own records only |

## Collection permissions

| Collection | Read | Create | Update | Delete |
|---|---|---|---|---|
| `appointments` | Super Admin; Manager; Sales; Institute Admin; Tailor; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin; Owner (the person the record belongs to) | Super Admin |
| `appointmentSlots` | Super Admin; Manager; Sales; Tailor; Institute Admin; Owner (the person the record belongs to) | Super Admin; Owner (the person the record belongs to) | Super Admin | Super Admin |
| `auditLogs` | Super Admin | Super Admin; Finance Officer; Owner (the person the record belongs to) | — (denied to all) | — (denied to all) |
| `corporateRequests` | Super Admin; Manager; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin; Manager | Super Admin |
| `customerBenefits` | Super Admin; Owner (the person the record belongs to) | Super Admin | Super Admin | — (denied to all) |
| `deliveries` | Super Admin; Manager; Owner (the person the record belongs to) | Super Admin; Manager | Super Admin; Manager | — (denied to all) |
| `expenses` | Super Admin; Finance Officer; Manager | Super Admin; Finance Officer | Super Admin | Super Admin |
| `fabrics` | Super Admin | Super Admin | Super Admin | — (denied to all) |
| `instituteAnnouncements` | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | Super Admin |
| `instituteApplications` | Super Admin; Institute Admin; Manager; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin; Institute Admin; Manager | Super Admin |
| `instituteAssessmentAnswerKeys` | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | — (denied to all) | Super Admin |
| `instituteAssessments` | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | — (denied to all) | Super Admin |
| `instituteAssessmentSubmissions` | Super Admin; Institute Admin; Manager; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin; Institute Admin; Manager | Super Admin |
| `instituteAssignments` | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | Super Admin |
| `instituteAttendance` | Super Admin; Institute Admin; Manager; Owner (the person the record belongs to) | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | Super Admin |
| `instituteCertificates` | Super Admin; Institute Admin; Manager; Owner (the person the record belongs to) | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | Super Admin |
| `instituteCompletionApprovals` | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | — (denied to all) | Super Admin |
| `instituteCourses` | Public | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | Super Admin |
| `instituteEnrollments` | Super Admin; Institute Admin; Manager; Owner (the person the record belongs to) | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | Super Admin |
| `instituteInstructorAssignments` | Super Admin; Institute Admin; Manager; Owner (the person the record belongs to) | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | Super Admin |
| `instituteInstructorProfiles` | Super Admin; Institute Admin; Manager; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin |
| `instituteLessonProgress` | Super Admin; Institute Admin; Manager; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin |
| `instituteLessons` | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | Super Admin |
| `instituteSessions` | Super Admin; Institute Admin; Manager; Owner (the person the record belongs to) | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | Super Admin |
| `instituteSessionSlots` | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | — (denied to all) | Super Admin; Institute Admin; Manager |
| `instituteSubmissions` | Super Admin; Institute Admin; Manager; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin; Institute Admin; Manager | Super Admin |
| `inventoryMovements` | Super Admin; Manager | Super Admin | — (denied to all) | — (denied to all) |
| `loyaltyTransactions` | Super Admin; Owner (the person the record belongs to) | Super Admin | — (denied to all) | — (denied to all) |
| `materialMovements` | Super Admin; Manager | Super Admin; Manager | — (denied to all) | — (denied to all) |
| `materials` | Super Admin; Manager | Super Admin; Manager | Super Admin; Manager | — (denied to all) |
| `measurements` | Super Admin; Manager; Tailor; Owner (the person the record belongs to) | Super Admin; Manager; Tailor; Owner (the person the record belongs to) | Super Admin; Manager; Tailor; Owner (the person the record belongs to) | Super Admin; Manager; Tailor; Owner (the person the record belongs to) |
| `newsletterSubscribers` | Super Admin | Public | Super Admin | Super Admin |
| `notifications` | Super Admin; Manager; Sales; Tailor; Owner (the person the record belongs to) | Super Admin; Finance Officer; Manager; Sales; Tailor; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin |
| `orders` | Super Admin; Finance Officer; Manager; Sales; Tailor; Owner (the person the record belongs to) | Super Admin; Owner (the person the record belongs to); Manager; Sales; Tailor | Super Admin; Finance Officer; Manager; Sales; Tailor; Owner (the person the record belongs to) | Super Admin |
| `paymentDeclarations` | Super Admin; Finance Officer; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin; Finance Officer | Super Admin |
| `payments` | Super Admin; Finance Officer; Owner (the person the record belongs to) | Super Admin; Finance Officer | Super Admin | Super Admin |
| `posOpenShifts` | Super Admin | Super Admin; Owner (the person the record belongs to) | — (denied to all) | Super Admin; Owner (the person the record belongs to) |
| `posShifts` | Super Admin; Finance Officer | Super Admin; Owner (the person the record belongs to) | Super Admin; Owner (the person the record belongs to) | — (denied to all) |
| `privacyRequests` | Super Admin; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin | Super Admin |
| `productionTasks` | Super Admin; Manager; Owner (the person the record belongs to) | Super Admin; Manager | Super Admin; Manager; Tailor; Owner (the person the record belongs to) | Super Admin; Manager |
| `products` | Any signed-in user | Super Admin | Super Admin | Super Admin |
| `publicCertificateVerifications` | Public | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager | Super Admin |
| `publicFAQs` | Super Admin; Manager | Super Admin; Manager | Super Admin; Manager | — (denied to all) |
| `publicProducts` | Public | Super Admin | Super Admin | Super Admin |
| `publicSettings` | Any signed-in user | Super Admin | Super Admin | Super Admin |
| `qualityApprovals` | Super Admin; Manager; Sales; Tailor | Super Admin; Manager | Super Admin; Manager | Super Admin; Manager |
| `qualityInspections` | Super Admin; Manager; Tailor; Owner (the person the record belongs to) | Super Admin; Manager; Owner (the person the record belongs to) | — (denied to all) | — (denied to all) |
| `referralClaims` | Super Admin; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin | Super Admin |
| `refunds` | Super Admin; Finance Officer; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin; Finance Officer | Super Admin |
| `reviews` | Super Admin; Manager; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin; Manager | Super Admin |
| `roles` | Super Admin; Owner (the person the record belongs to) | Super Admin | Super Admin | Super Admin |
| `sales` | Super Admin; Finance Officer; Manager; Sales | Super Admin | Super Admin | Super Admin |
| `siteMedia` | Super Admin; Manager | Super Admin; Manager | Super Admin; Manager | Super Admin; Manager |
| `staffIdClaims` | Super Admin | Super Admin | — (denied to all) | — (denied to all) |
| `staffProfiles` | Super Admin; Manager; Owner (the person the record belongs to) | Super Admin | Super Admin | — (denied to all) |
| `suppliers` | Super Admin; Manager | Super Admin; Manager | Super Admin; Manager | — (denied to all) |
| `supportTickets` | Super Admin; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin | Super Admin |
| `systemBackups` | Super Admin | — (denied to all) | — (denied to all) | — (denied to all) |
| `trainingEnquiries` | Super Admin; Manager; Institute Admin; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin; Manager; Institute Admin | Super Admin |
| `trainingWindows` | Public | Super Admin; Institute Admin; Manager | Super Admin; Institute Admin; Manager; Owner (the person the record belongs to) | Super Admin |
| `users` | Super Admin; Manager; Sales; Owner (the person the record belongs to) | Owner (the person the record belongs to) | Super Admin; Owner (the person the record belongs to) | Super Admin |
