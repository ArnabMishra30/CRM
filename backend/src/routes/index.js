/**
 * API v1 router. Mounts health probes and every domain module under /api/v1.
 * Domain routers are added as their modules are implemented; each owns its own
 * authentication/authorization at the route level.
 */
import { Router } from 'express';
import { healthRouter } from './health.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { rbacRouter } from '../modules/rbac/rbac.routes.js';
import { customerRouter } from '../modules/customer/customer.routes.js';
import { complaintRouter } from '../modules/complaint/complaint.routes.js';
import { technicianRouter } from '../modules/technician/technician.routes.js';
import { inventoryRouter } from '../modules/inventory/inventory.routes.js';
import { challanRouter } from '../modules/challan/challan.routes.js';
import { purchaseOrderRouter } from '../modules/purchase-order/purchaseOrder.routes.js';
import { partsRouter } from '../modules/parts/parts.routes.js';
import { amcRouter } from '../modules/amc/amc.routes.js';
import { claimRouter } from '../modules/claim/claim.routes.js';
import { reportRouter } from '../modules/report/report.routes.js';
import { hrRouter } from '../modules/hr/hr.routes.js';
import { configRouter } from '../modules/config/config.routes.js';
import { financeConfigRouter } from '../modules/finance-config/financeConfig.routes.js';
import { attachmentRouter } from '../modules/attachment/attachment.routes.js';
import { notificationRouter } from '../modules/notification/notification.routes.js';
import { auditRouter } from '../modules/audit/audit.routes.js';
import { documentRouter } from '../modules/document/document.routes.js';
import { integrationRouter } from '../modules/integration/integration.routes.js';
import { productRouter } from '../modules/product/product.routes.js';
import { catalogRouter } from '../modules/catalog/catalog.routes.js';
import { salesRouter } from '../modules/sales/sales.routes.js';
import { commissionRouter } from '../modules/commission/commission.routes.js';
import { payrollRouter } from '../modules/payroll/payroll.routes.js';
import { fieldServiceRouter, publicRouter } from '../modules/fieldservice/fieldservice.routes.js';

export const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/rbac', rbacRouter);
apiRouter.use('/customers', customerRouter);
apiRouter.use('/complaints', complaintRouter);
apiRouter.use('/technicians', technicianRouter);
apiRouter.use('/inventory', inventoryRouter);
apiRouter.use('/challans', challanRouter);
apiRouter.use('/purchase-orders', purchaseOrderRouter);
apiRouter.use('/parts', partsRouter);
apiRouter.use('/amc', amcRouter);
apiRouter.use('/claims', claimRouter);
apiRouter.use('/reports', reportRouter);
apiRouter.use('/hr', hrRouter);
apiRouter.use('/config', configRouter);
apiRouter.use('/finance-config', financeConfigRouter);
apiRouter.use('/attachments', attachmentRouter);
apiRouter.use('/notifications', notificationRouter);
apiRouter.use('/audit', auditRouter);
apiRouter.use('/documents', documentRouter);
apiRouter.use('/integrations', integrationRouter);
apiRouter.use('/products', productRouter);
apiRouter.use('/catalog', catalogRouter);
apiRouter.use('/sales', salesRouter);
apiRouter.use('/commission', commissionRouter);
apiRouter.use('/payroll', payrollRouter);
apiRouter.use('/field-service', fieldServiceRouter);
apiRouter.use('/public', publicRouter);

export default apiRouter;
