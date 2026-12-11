# Firestore data structure

_Generated from `firestore.rules` by `scripts/generate-rules-docs.mjs` — do not edit by hand; re-run the script after changing the rules._

Top-level collections, the fields accepted when a document is created (the rules reject unknown fields), and any sub-collections. Money in older modules is stored as whole naira; newer modules (materials, POS shifts) store integer **kobo**. Timestamps are server timestamps.

| Collection | Fields accepted on create | Sub-collections |
|---|---|---|
| `appointments` | `customerUid`, `customerName`, `customerEmail`, `service`, `appointmentDate`, `appointmentTime`, `purpose`, `status`, `createdAt`, `updatedAt` | — |
| `appointmentSlots` | `appointmentId`, `appointmentDate`, `appointmentTime`, `updatedAt` | — |
| `auditLogs` | `actorUid`, `actorRole`, `action`, `entityType`, `entityId`, `summary`, `createdAt` | — |
| `corporateRequests` | `customerUid`, `customerEmail`, `customerName`, `organisation`, `contactName`, `phone`, `requestType`, `quantity`, `preferredDueDate`, `location`, `details`, `status`, `staffNote`, `createdAt`, `updatedAt` | — |
| `customerBenefits` | _varies by case — see rules_ | — |
| `deliveries` | `orderId`, `orderNumber`, `customerUid`, `method`, `status`, `deliveryAddress`, `dispatchDate`, `collectionDate`, `recipientName`, `customerConfirmed`, `proofNote`, `notes`, `responsibleStaffUid`, `responsibleStaffName`, `createdAt`, `updatedAt` | — |
| `expenses` | `title`, `category`, `amount`, `currency`, `expenseDate`, `method`, `note`, `createdAt`, `createdBy` | — |
| `fabrics` | _varies by case — see rules_ | — |
| `instituteAnnouncements` | `courseId`, `title`, `message`, `expiresOn`, `audience`, `createdBy`, `createdAt`, `updatedAt` | — |
| `instituteApplications` | `applicationRef`, `customerUid`, `fullName`, `email`, `phone`, `address`, `courseId`, `courseTitle`, `windowId`, `windowTitle`, `mode`, `experience`, `note`, `status`, `paymentStatus`, `createdAt`, `updatedAt` | — |
| `instituteAssessmentAnswerKeys` | `assessmentId`, `courseId`, `correctOptions`, `pointsPerQuestion`, `createdBy`, `createdAt` | — |
| `instituteAssessments` | `courseId`, `courseTitle`, `title`, `instructions`, `dueDate`, `dueAt`, `questions`, `assessmentType`, `published`, `createdBy`, `createdAt`, `updatedAt` | — |
| `instituteAssessmentSubmissions` | `assessmentId`, `courseId`, `assessmentTitle`, `studentUid`, `studentName`, `answers`, `status`, `submittedAt`, `createdAt`, `updatedAt` | — |
| `instituteAssignments` | _varies by case — see rules_ | — |
| `instituteAttendance` | `studentUid`, `studentId`, `studentName`, `courseId`, `courseTitle`, `windowId`, `date`, `status`, `markedBy`, `markedAt`, `updatedAt` | — |
| `instituteCertificates` | `certificateRef`, `studentUid`, `studentId`, `studentName`, `courseId`, `courseTitle`, `windowId`, `windowTitle`, `status`, `issuedAt`, `issuedBy`, `createdAt` | — |
| `instituteCompletionApprovals` | `studentUid`, `courseId`, `certificateRef`, `status`, `checks`, `approvedBy`, `approvedAt`, `createdAt` | — |
| `instituteCourses` | _varies by case — see rules_ | — |
| `instituteEnrollments` | _varies by case — see rules_ | — |
| `instituteInstructorAssignments` | `instructorUid`, `courseId`, `courseTitle`, `active`, `assignedBy`, `assignedAt`, `updatedAt` | — |
| `instituteInstructorProfiles` | `instructorUid`, `fullName`, `phone`, `qualifications`, `specialization`, `bio`, `availability`, `createdAt`, `updatedAt` | — |
| `instituteLessonProgress` | `studentUid`, `courseId`, `lessonId`, `lessonTitle`, `completed`, `completedAt`, `updatedAt` | — |
| `instituteLessons` | _varies by case — see rules_ | — |
| `instituteSessions` | `courseId`, `courseTitle`, `instructorUid`, `title`, `startsAt`, `endsAt`, `mode`, `venue`, `meetingUrl`, `notes`, `status`, `published`, `slotLockIds`, `createdBy`, `createdAt`, `updatedAt` | — |
| `instituteSessionSlots` | `sessionId`, `resourceToken`, `bucket`, `createdAt` | — |
| `instituteSubmissions` | `assignmentId`, `courseId`, `assignmentTitle`, `studentUid`, `studentName`, `answer`, `status`, `submittedAt`, `createdAt`, `updatedAt` | — |
| `inventoryMovements` | `productId`, `productName`, `sku`, `type`, `quantity`, `previousStock`, `newStock`, `createdAt`, `createdBy`, `reason`, `receiptNumber` | — |
| `loyaltyTransactions` | `customerUid`, `pointsDelta`, `reason`, `createdAt`, `createdBy` | — |
| `materialMovements` | `materialId`, `itemRef`, `materialName`, `type`, `quantity`, `previousQty`, `newQty`, `reason`, `orderId`, `orderNumber`, `fromLocation`, `toLocation`, `createdAt`, `createdBy`, `createdByRole` | — |
| `materials` | `itemRef`, `name`, `category`, `description`, `quantity`, `unit`, `costKobo`, `sellingKobo`, `supplierId`, `supplierName`, `reorderLevel`, `location`, `active`, `lastMovementId`, `createdAt`, `updatedAt`, `createdBy` | — |
| `measurements` | `customerUid`, `customerName`, `profileName`, `garmentType`, `chest`, `waist`, `hip`, `shoulder`, `sleeve`, `length`, `neck`, `inseam`, `bicep`, `wrist`, `armhole`, `shirtLength`, `acrossBack`, `outseam`, `thigh`, `knee`, `ankle`, `frontRise`, `backRise`, `bust`, `underBust`, `bustPoint`, `dressLength`, `waistToHip`, `skirtLength`, `jacketLength`, `blouseLength`, `abdomen`, `upperArm`, `elbow`, `shoulderToBust`, `bustSeparation`, `frontWaistLength`, `backWaistLength`, `upperWaist`, `crotch`, `trouserWaist`, `trouserHip`, `notes`, `createdAt`, `updatedAt` | `revisions` |
| `newsletterSubscribers` | `email`, `consent`, `status`, `source`, `createdAt` | — |
| `notifications` | `customerUid`, `orderId`, `orderNumber`, `type`, `title`, `message`, `stage`, `stageLabel`, `createdAt`, `readAt` | — |
| `orders` | `customerUid`, `customerName`, `customerEmail`, `orderNumber`, `item`, `description`, `category`, `fabric`, `colour`, `quantity`, `measurementMethod`, `preferredDate`, `deliveryMethod`, `instructions`, `status`, `paymentStatus`, `createdAt`, `updatedAt` | `events`, `referenceDesigns`, `progressUpdates` |
| `paymentDeclarations` | `orderId`, `orderNumber`, `customerUid`, `customerName`, `amount`, `currency`, `method`, `reference`, `transferDate`, `payerName`, `note`, `status`, `evidenceFileId`, `evidenceFileName`, `evidenceContentType`, `evidenceSize`, `evidenceDriveUrl`, `createdAt`, `updatedAt` | — |
| `payments` | `orderId`, `orderNumber`, `customerUid`, `customerName`, `amount`, `currency`, `method`, `reference`, `note`, `declarationId`, `createdAt`, `createdBy` | — |
| `posOpenShifts` | `shiftId`, `openedAt` | — |
| `posShifts` | `cashierUid`, `cashierName`, `status`, `openingCashKobo`, `openedAt` | — |
| `privacyRequests` | `customerUid`, `customerEmail`, `requestType`, `details`, `status`, `staffNote`, `createdAt`, `updatedAt` | — |
| `productionTasks` | `orderId`, `orderNumber`, `step`, `assigneeUid`, `assigneeName`, `dueDate`, `notes`, `status`, `createdBy`, `createdAt`, `updatedAt` | — |
| `products` | `name`, `sku`, `category`, `description`, `price`, `costPrice`, `currency`, `stock`, `imageUrl`, `galleryImages`, `availableColors`, `fabricOptions`, `customizationOptions`, `availableSizes`, `featured`, `barcode`, `published`, `availability`, `active`, `createdAt`, `updatedAt`, `createdBy` | — |
| `publicCertificateVerifications` | `certificateRef`, `studentName`, `courseTitle`, `windowTitle`, `status`, `issuedAt`, `revokedAt`, `revocationReason`, `updatedAt` | — |
| `publicFAQs` | _varies by case — see rules_ | — |
| `publicProducts` | `name`, `category`, `description`, `price`, `currency`, `imageUrl`, `galleryImages`, `availableColors`, `fabricOptions`, `customizationOptions`, `availableSizes`, `featured`, `availability`, `updatedAt` | — |
| `publicSettings` | `appointmentTypes`, `expenseCategories`, `productCategories`, `stageLabels`, `termsText`, `privacyText`, `updatedAt`, `updatedBy` | — |
| `qualityApprovals` | `orderId`, `inspectionId`, `approvedBy`, `approvedAt` | — |
| `qualityInspections` | `orderId`, `orderNumber`, `customerUid`, `assignedDesignerUid`, `inspectorUid`, `inspectorName`, `inspectionDate`, `stitching`, `measurementAccuracy`, `fabricQuality`, `finishing`, `designAccuracy`, `specifications`, `result`, `defects`, `correctiveActions`, `createdAt` | — |
| `referralClaims` | `customerUid`, `referrerEmail`, `referralCode`, `referredName`, `referredEmail`, `referredPhone`, `note`, `status`, `reviewNote`, `createdAt`, `updatedAt` | — |
| `refunds` | `paymentId`, `orderId`, `orderNumber`, `customerUid`, `customerEmail`, `amount`, `currency`, `reason`, `status`, `reviewNote`, `refundReference`, `createdAt`, `updatedAt` | — |
| `reviews` | `orderId`, `customerUid`, `customerName`, `rating`, `comment`, `status`, `createdAt` | — |
| `roles` | _varies by case — see rules_ | — |
| `sales` | `receiptNumber`, `customerName`, `items`, `subtotal`, `total`, `totalCost`, `grossProfit`, `amountPaid`, `balance`, `paymentStatus`, `paymentMethod`, `currency`, `createdAt`, `createdBy` | — |
| `siteMedia` | _varies by case — see rules_ | — |
| `staffIdClaims` | `uid`, `createdAt` | — |
| `staffProfiles` | `fullName`, `phone`, `department`, `employmentStatus`, `startDate`, `notes`, `role`, `email`, `staffId`, `createdAt`, `updatedAt`, `createdBy` | — |
| `suppliers` | `name`, `contactPerson`, `phone`, `email`, `address`, `notes`, `active`, `createdAt`, `updatedAt`, `createdBy` | — |
| `supportTickets` | `customerUid`, `customerName`, `customerEmail`, `category`, `subject`, `message`, `status`, `staffReply`, `createdAt`, `updatedAt` | — |
| `systemBackups` | _varies by case — see rules_ | — |
| `trainingEnquiries` | `customerUid`, `customerName`, `customerEmail`, `course`, `mode`, `message`, `status`, `createdAt`, `updatedAt` | — |
| `trainingWindows` | _varies by case — see rules_ | — |
| `users` | `uid`, `displayName`, `email`, `accountType`, `createdAt`, `updatedAt` | — |

## Indexes
No composite indexes are required: every query used by the application filters on at most one field and orders on at most one (single-field indexes are automatic). Reports read bounded, newest-first slices (`orderBy` + `limit`) so they stay inside the free-tier read quota.
