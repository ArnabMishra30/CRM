# 02 — Table Catalog

> Every table: purpose · PK · important columns · FKs (real relations) · soft FKs · unique · indexes. Full column lists live in [`../../prisma/schema.prisma`](../../prisma/schema.prisma); this is the review map.
> All tables have `id` (cuid PK) and timestamps unless noted. **Soft FK** = scalar `*Id` without a relation (see [00 §6](00-database-overview.md)).

## A. Identity & Access
| Table | Purpose | FKs | Soft FK | Unique | Indexes |
|-------|---------|-----|---------|--------|---------|
| `organizations` | org root (single-tenant now) | — | — | code | — |
| `branches` | region/branch hierarchy | organizationId, parentId(self) | — | code | organizationId, parentId |
| `dealers` | external dealer orgs | branchId? | — | code | branchId |
| `users` | login identity | dealerId?, homeBranchId? | — | email, username | dealerId, homeBranchId |
| `roles` | configurable permission bundles | — | — | key | — |
| `permissions` | `module:action` catalogue; `isSensitive` | — | — | key | module |
| `role_permissions` | role↔permission (M:N) | roleId, permissionId | — | PK(roleId,permissionId) | permissionId |
| `user_roles` | user↔role (M:N, multi-role) | userId, roleId | assignedBy | PK(userId,roleId) | roleId |
| `scope_grants` | record-level scope (branch/dealer/self/div) | userId | — | (userId,scopeType,branchId,dealerId,refId) | userId |
| `refresh_tokens` | JWT refresh rotation/revocation | userId | — | tokenHash | userId |
| `password_reset_tokens` | reset flow | — | userId | tokenHash | userId |

## B. Masters & Config
| Table | Purpose | FKs | Soft FK | Unique | Indexes |
|-------|---------|-----|---------|--------|---------|
| `brands` | brand master | — | — | code | — |
| `product_divisions` | CPD/BPD-style divisions | — | — | code | — |
| `product_categories` | category/subcategory (self) | divisionId?, parentId(self) | — | code | divisionId, parentId |
| `product_models` | model master (+ freeInstall) | categoryId?, divisionId?, brandId? | companyCodeId | code | categoryId, brandId |
| `spare_parts` | part master; `isDiscontinued` flag | — | companyCodeId | partCode | sapCode, isDiscontinued |
| `boms` | model↔part BOM | productModelId, sparePartId | — | (productModelId,sparePartId) | sparePartId |
| `alternate_parts` | main↔alternate part | mainPartId, alternatePartId | — | (mainPartId,alternatePartId) | alternatePartId |
| `warranty_policies` | model/part warranty history (validity) | productModelId?, sparePartId? | — | — | productModelId, sparePartId |
| `ecatalogue_documents` | exploded-parts catalogue ref | productModelId | attachmentId | — | productModelId |
| `service_categories` | service grouping | — | — | code | — |
| `complaint_types` | service-call type (chargeable default) | serviceCategoryId? | — | code | serviceCategoryId |
| `company_codes` | configurable company codes | — | — | code | — |
| `reason_codes` | all reason lists by category | — | — | (category,code) | category |
| `number_sequences` | atomic business-code generator | — | — | PK(key) | — |
| `business_policies` | versioned misc policy registry | — | updatedBy | (key,version) | (key,isActive) |
| `sla_policies` | SLA by type/priority/company | complaintTypeId? | companyCodeId,serviceCategoryId | — | complaintTypeId, priority |
| `gst_tax_configs` | configurable GST rates (dated) | — | — | — | hsnCode |
| `billing_entities` | claim billed-to (Principal) | — | — | — | — |

## C. Customer
| Table | Purpose | FKs | Soft FK | Unique | Indexes |
|-------|---------|-----|---------|--------|---------|
| `customers` | profile; `status`, `normalizedPhone` for dedupe (merge via `customer_merges` only) | dealerId? | createdByUserId | customerCode | normalizedPhone, status, dealerId |
| `customer_addresses` | multiple addresses / service locations; lat/lng | customerId | — | — | customerId |
| `customer_contacts` | extra contacts | customerId | — | — | customerId |
| `customer_products` | owned product: serial/purchase/warranty/WRN | customerId, productModelId | soldByDealerId | — | customerId, serialNumber |
| `customer_merges` | merge history (preserves refs) | survivingCustomerId, mergedCustomerId | performedByUserId, reasonCodeId | mergedCustomerId | survivingCustomerId |

## D. Complaint & Service
| Table | Purpose | FKs | Soft FK | Unique | Indexes |
|-------|---------|-----|---------|--------|---------|
| `complaints` | service request; status, warranty/charge snapshot, SLA, CR, reopenCount, requiresFinancialReview | customerId, customerProductId?, serviceAddressId?, branchId, dealerId?, serviceCategoryId?, complaintTypeId?, slaPolicyId?, amcContractId?, currentAssignmentId? | loggedByUserId, closedByUserId | complaintNo, currentAssignmentId | customerId, branchId, status, complaintTypeId, createdAt |
| `complaint_status_history` | every status change | complaintId | reasonCodeId, changedByUserId | — | complaintId |
| `assignments` | assignment + reassignment history; current = `complaints.currentAssignmentId` (sole source); supersededBy(self) | complaintId, technicianId, supersededById? | assignedByUserId, rejectReasonId | supersededById | complaintId, technicianId, status |
| `visits` | multiple visits; GPS check-in/out; delay/abort | complaintId, assignmentId?, technicianId | delayReasonId, abortReasonId | (complaintId,visitNo) | technicianId, status |
| `visit_proofs` | multi-signal proof; isPrimary | visitId | attachmentId, otpVerificationId | — | visitId |
| `otp_verifications` | customer OTP; hashed code; attempts/maxAttempts, resend throttle, consumedAt (1-time) | visitId | — | *partial:* 1 PENDING/(visit,purpose) [08§8c] | (visitId,status) |
| `job_reports` | report + manager verification | complaintId, visitId?, technicianId | verifiedByUserId, rejectionReasonId | — | complaintId, status, technicianId |
| `attachments` | polymorphic files (photos/reports/certs) | — | entityId, uploadedByUserId | — | (entityType,entityId) |
| `part_requests` | request→approve→issue/consume/return | complaintId, sparePartId, alternateOfPartId? | requestedByTechId, approvedByUserId, rejectionReasonId | — | complaintId, status |
| `escalations` | TAT escalation tickets | complaintId | raisedByUserId, resolvedByUserId, escalationReasonId, pendingReasonId | escalationNo | complaintId, status |
| `escalation_history` | escalation timeline | escalationId | changedByUserId | — | escalationId |
| `replacement_inquiries` | replacement workflow | complaintId, productModelId? | raisedByUserId, decisionByUserId | inquiryNo | complaintId |

## E. Inventory (ledger)
| Table | Purpose | FKs | Soft FK | Unique | Indexes |
|-------|---------|-----|---------|--------|---------|
| `inventory_locations` | branch store / engineer / WH / transit | branchId?, technicianId?(1:1) | — | code, technicianId | branchId |
| `storage_bins` | bins within a location | inventoryLocationId | — | (locationId,code) | — |
| `stock_balances` | derived balance per loc/bin/part/condition; reserved; `version` | inventoryLocationId, storageBinId?, sparePartId | — | (loc,bin,part,condition) + *2 partial* bin-present/bin-null [08§8a] | sparePartId |
| `stock_movements` | **append-only ledger**; from/to loc+bin, mode RGP/NRGP, refs | sparePartId, fromLocationId?, toLocationId?, fromBinId?, toBinId?, complaintId?, visitId?, challanId? | technicianId, performedByUserId | movementNo | sparePartId, type, (referenceType,referenceId), complaintId, occurredAt |
| `challans` | gate pass / transfer doc | fromLocationId, toLocationId | createdByUserId | challanNo | status |
| `challan_lines` | challan items | challanId, sparePartId | — | — | challanId |
| `purchase_orders` | MSL/reorder PO | branchId?, locationId? | createdByUserId | poNo | status, branchId |
| `purchase_order_lines` | PO items | purchaseOrderId, sparePartId | — | — | purchaseOrderId |
| `retail_sales` | counter sale | — | locationId, createdByUserId | saleNo | — |
| `retail_sale_lines` | sale items (price/tax) | retailSaleId, sparePartId | — | — | retailSaleId |
| `stock_reconciliations` | physical count session | locationId? | startedByUserId, closedByUserId | reconNo | status, locationId |
| `stock_reconciliation_lines` | count vs system + variance | reconciliationId, sparePartId | adjustmentMovementId, approvedByUserId | — | reconciliationId |
| `sap_inward_documents` | modelled SAP inward (no live sync) | — | receivedByUserId | sapDocNo | status |
| `sap_inward_lines` | inward items + GST + bin | sapInwardId, sparePartId? | storageBinId | — | sapInwardId |

## F. AMC
| Table | Purpose | FKs | Soft FK | Unique | Indexes |
|-------|---------|-----|---------|--------|---------|
| `amc_plans` | pack/slab catalogue (price placeholder) | — | divisionId, companyCodeId | code | — |
| `amc_leads` | lead pipeline | customerId? | divisionId, branchId, assignedToUserId, createdByUserId | leadNo | status, customerId |
| `amc_contracts` | contract; validity, payment, renewal(self) | customerId, amcPlanId, branchId?, renewedFromId? | soldByUserId, soldByDealerId, leadId, certificateAttId | contractNo, renewedFromId | customerId, status, endDate |
| `amc_contract_products` | covered products | amcContractId, productModelId? | — | — | amcContractId |
| `amc_status_history` | AMC status changes | amcContractId | changedByUserId | — | amcContractId |
| `amc_stock_balances` | slab stock per branch | amcPlanId, branchId | — | (branchId,amcPlanId) | — |
| `amc_stock_movements` | slab ledger (IN/OUT) | amcPlanId, branchId | performedByUserId | — | amcPlanId, branchId |
| `amc_orders` | purchase of slab stock (SAP); `status`(AmcOrderStatus) **+ separate** `paymentStatus` | — | branchId, companyCodeId, orderedByUserId | orderNo | status, paymentStatus |
| `amc_order_lines` | order items | amcOrderId, amcPlanId | — | — | amcOrderId |

## G. Claims & Financial
| Table | Purpose | FKs | Soft FK | Unique | Indexes |
|-------|---------|-----|---------|--------|---------|
| `payout_matrices` | versioned SSI config header | — | createdByUserId, approvedByUserId | (name,version) | status |
| `payout_matrix_rules` | rule by call-type×warranty×category×company×location | payoutMatrixId, complaintTypeId?, productCategoryId? | companyCodeId, locationId | (matrix,type,warranty,category,company,location) + COALESCE expr idx [08§8d] | payoutMatrixId |
| `claim_lines` | one per verified complaint (**no dup payout**); **appliedPayoutAmount snapshot**; submittedAt, resubmitCount | complaintId(1:1), payoutMatrixId?, proformaInvoiceId? | jobReportId, payoutMatrixRuleId, branchId, ssiApprovedByUserId, rejectionReasonId | complaintId | status, (claimPeriodYear,claimPeriodMonth) |
| `claim_status_history` | **append-only** claim decisions (submit/approve/reject/resubmit) + amount snapshot | claimLineId | payoutMatrixId, reasonCodeId, changedByUserId | — | claimLineId |
| `proforma_invoices` | monthly PI roll-up (→ many `tax_invoices`) | branchId | generatedByUserId, approvedByUserId, rejectionReasonId | piNo, (branchId,year,month) | status |
| `tax_invoices` | GST invoice; **many revisions/PI, 1 active**; revision(self) | proformaInvoiceId, billingEntityId, revisedFromId? | cancellationReasonId | invoiceNo, revisedFromId; *partial* 1 ISSUED/PI [08§8b] | status, proformaInvoiceId |
| `tax_invoice_lines` | invoice lines (HSN, CGST/SGST/IGST) | taxInvoiceId | — | — | taxInvoiceId |
| `credit_notes` | cancellation/revision credit | taxInvoiceId | reasonCodeId, issuedByUserId | creditNoteNo | taxInvoiceId |
| `payments` | partial payments + TDS/adjustment | taxInvoiceId | recordedByUserId | paymentNo | taxInvoiceId |

## H. Notifications, Integration, Audit
| Table | Purpose | FKs | Soft FK | Unique | Indexes |
|-------|---------|-----|---------|--------|---------|
| `notifications` | in-app/SMS/email/push + status | userId | — | — | (userId,status) |
| `notification_preferences` | per-user channel prefs | userId | — | (userId,category,channel) | — |
| `integration_configs` | enable/settings per integration | — | updatedByUserId | key | — |
| `integration_logs` | inbound/outbound call logs | — | — | — | (integrationKey,status) |
| `outbox_events` | reliable outbound dispatch; idempotent (dedupeKey) + maxAttempts/lastError | — | — | dedupeKey | (status,availableAt) |
| `external_references` | internal↔external id map | — | entityId | (system,externalId,entityType) | (entityType,entityId) |
| `audit_logs` | append-only important ops; optional rowHash/prevHash chain + REVOKE | — | actorUserId, entityId | — | (entityType,entityId), actorUserId, module, createdAt |

## I. Technician & J. HR (future)
| Table | Purpose | FKs | Soft FK | Unique | Indexes |
|-------|---------|-----|---------|--------|---------|
| `technicians` | field user; standing; links User now / Employee later | userId(1:1), employeeId?(1:1) | branchId | userId, employeeId, code | branchId |
| `attendances` | daily attendance (technician now / **employee future**) | technicianId?, employeeId? | markedByUserId | (technicianId,date),(employeeId,date) + *2 partial* [08§8e] | employeeId |
| `technician_performance_signals` | delays/rejects/behaviour → standing | technicianId | complaintId, createdByUserId | — | (technicianId,type) |
| `skills` | configurable skill master (replaces free-form text) | — | — | code | — |
| `technician_skills` | technician↔skill (M:N) + `SkillLevel` | technicianId, skillId | — | PK(technicianId,skillId) | skillId |
| `employees` *(future)* | HR employee; transfer/exit | userId?(1:1), branchId? | — | employeeCode, userId | branchId |
| `leave_types` *(future)* | leave catalogue | — | — | code | — |
| `leave_requests` *(future)* | leave workflow (`LeaveStatus`) | employeeId, leaveTypeId | approvedByUserId | — | employeeId |
| `salary_structures` *(future, sensitive)* | pay components (JSON) | employeeId | — | — | employeeId |
| `payroll_periods` *(future)* | monthly run (`PayrollStatus`) | — | — | (year,month) | — |
| `payslips` *(future, sensitive)* | per-employee payslip (`PayslipStatus`) | payrollPeriodId, employeeId | — | (period,employee) | — |
| `incentive_rules` *(future)* | configurable incentive config | — | — | (name,version) | — |
| `incentive_records` *(future)* | earned incentive; service-gated (`IncentiveStatus`) | employeeId, incentiveRuleId? | complaintId, claimLineId, approvedByUserId | — | (employeeId,status) |

**Total: 98 tables** (95 before Prompt 3.1 + `claim_status_history`, `skills`, `technician_skills`; count verified against `prisma/schema.prisma`). Every table has a distinct purpose; none exists only to pad the schema (verified in [10](10-database-review-checklist.md)).
