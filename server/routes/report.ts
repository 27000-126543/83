import { Router, Response } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import reportService from '../services/reportService';
import { createReadStream, existsSync } from 'fs';

const router = Router();

router.get('/latest', async (req, res, next) => {
  try {
    const report = await reportService.getLatestReport();
    if (!report) {
      res.status(404).json({ message: '暂无报告' });
      return;
    }
    res.json({
      success: true,
      data: report,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/week/:year/:weekNumber', async (req, res, next) => {
  try {
    const year = parseInt(req.params.year);
    const weekNumber = parseInt(req.params.weekNumber);
    const report = await reportService.getReportByWeek(year, weekNumber);
    if (!report) {
      res.status(404).json({ message: '报告不存在' });
      return;
    }
    res.json({
      success: true,
      data: report,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await reportService.getReportList(page, limit);
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:reportId/export/pdf', async (req, res: Response, next) => {
  try {
    const filePath = await reportService.exportReportToPDF(req.params.reportId);

    if (!existsSync(filePath)) {
      res.status(404).json({ message: 'PDF文件不存在' });
      return;
    }

    const stat = require('fs').statSync(filePath);
    const fileSize = stat.size;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', fileSize);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="weekly-report-${req.params.reportId}.pdf"`
    );

    const fileStream = createReadStream(filePath);
    fileStream.pipe(res);
  } catch (error) {
    next(error);
  }
});

router.post('/generate', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }

    const secret = req.headers['x-admin-secret'];
    if (secret !== process.env.ADMIN_SECRET) {
      res.status(403).json({ message: '权限不足' });
      return;
    }

    const report = await reportService.generateWeeklyReport();
    res.json({
      success: true,
      data: report,
      message: '报告生成成功',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:reportId/heatmap', async (req, res, next) => {
  try {
    const report = await reportService.getReportByWeek(
      parseInt(req.query.year as string) || new Date().getFullYear(),
      parseInt(req.query.week as string) || 1
    );
    if (!report) {
      res.status(404).json({ message: '报告不存在' });
      return;
    }
    res.json({
      success: true,
      data: report.elementHeatmap,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:reportId/borrow-curve', async (req, res, next) => {
  try {
    const report = await reportService.getReportByWeek(
      parseInt(req.query.year as string) || new Date().getFullYear(),
      parseInt(req.query.week as string) || 1
    );
    if (!report) {
      res.status(404).json({ message: '报告不存在' });
      return;
    }
    res.json({
      success: true,
      data: report.borrowCurve,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:reportId/competition-stats', async (req, res, next) => {
  try {
    const report = await reportService.getReportByWeek(
      parseInt(req.query.year as string) || new Date().getFullYear(),
      parseInt(req.query.week as string) || 1
    );
    if (!report) {
      res.status(404).json({ message: '报告不存在' });
      return;
    }
    res.json({
      success: true,
      data: report.competitionStats,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:reportId/trade-stats', async (req, res, next) => {
  try {
    const report = await reportService.getReportByWeek(
      parseInt(req.query.year as string) || new Date().getFullYear(),
      parseInt(req.query.week as string) || 1
    );
    if (!report) {
      res.status(404).json({ message: '报告不存在' });
      return;
    }
    res.json({
      success: true,
      data: report.tradeStats,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
