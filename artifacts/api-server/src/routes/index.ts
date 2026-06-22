import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import studentsRouter from "./students";
import incidentsRouter from "./incidents";
import reportCardsRouter from "./report_cards";
import messagesRouter from "./messages";
import dashboardRouter from "./dashboard";
import turmasRouter from "./turmas";
import chamadasRouter from "./chamadas";
import agendaRouter from "./agenda";
import responsavelRouter from "./responsavel";
import financialRouter from "./financial";
import responsaveisRouter from "./responsaveis";
import inboxRouter from "./inbox";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(studentsRouter);
router.use(incidentsRouter);
router.use(reportCardsRouter);
router.use(messagesRouter);
router.use(dashboardRouter);
router.use(turmasRouter);
router.use(chamadasRouter);
router.use(agendaRouter);
router.use(responsavelRouter);
router.use(financialRouter);
router.use(responsaveisRouter);
router.use(inboxRouter);

export default router;
