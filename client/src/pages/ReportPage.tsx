import { useEffect, useState } from 'react';
import { Card, Tabs, Row, Col, Statistic, Button, Select, Table, message, Tag, List } from 'antd';
import { FileTextOutlined, DownloadOutlined, BarChartOutlined, LineChartOutlined, PieChartOutlined } from '@ant-design/icons';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, LineElement, PointElement } from 'chart.js';
import { Radar, Line, Bar, Doughnut } from 'react-chartjs-2';
import { reportAPI } from '../api';
import type { Report } from '../types';
import dayjs from 'dayjs';

const { Option } = Select;
const { TabPane } = Tabs;

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, LineElement, PointElement);

const elementEmojis: Record<string, string> = {
  fire: '🔥', ice: '❄️', lightning: '⚡', earth: '🌍',
  wind: '🌪️', light: '☀️', dark: '🌑', arcane: '✨',
};

const elementNames: Record<string, string> = {
  fire: '火焰', ice: '冰霜', lightning: '雷电', earth: '大地',
  wind: '风暴', light: '光明', dark: '暗影', arcane: '奥术',
};

const elementColors: Record<string, string> = {
  fire: '#ff4d4f', ice: '#1890ff', lightning: '#faad14', earth: '#a0d911',
  wind: '#13c2c2', light: '#fadb14', dark: '#722ed1', arcane: '#eb2f96',
};

const rarityNames: Record<string, string> = {
  common: '普通', uncommon: '优秀', rare: '稀有',
  epic: '史诗', legendary: '传说', mythic: '神话',
};

export default function ReportPage() {
  const [latestReport, setLatestReport] = useState<Report | null>(null);
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [availableWeeks, setAvailableWeeks] = useState<number[]>([]);

  useEffect(() => {
    loadLatestReport();
  }, []);

  const loadLatestReport = async () => {
    try {
      setLoading(true);
      const data = await reportAPI.getLatestReport();
      setLatestReport(data as Report);
      if (data) {
        setSelectedWeek((data as Report).weekNumber);
        const weeks: number[] = [];
        for (let i = Math.max(1, (data as Report).weekNumber - 7); i <= (data as Report).weekNumber; i++) {
          weeks.push(i);
        }
        setAvailableWeeks(weeks);
      }
    } catch (error) {
      console.error('Failed to load report:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadWeekReport = async (weekNumber: number) => {
    try {
      setLoading(true);
      const data = await reportAPI.getReportByWeek(weekNumber);
      setLatestReport(data as Report);
    } catch (error: any) {
      message.error(error.response?.data?.message || '加载失败');
    } finally {
      setLoading(false);
    }
  };

  const handleExportPDF = async () => {
    if (!latestReport) return;
    try {
      const blob: any = await reportAPI.exportPDF(latestReport._id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `weekly-report-${latestReport.weekNumber}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      message.success('PDF 导出成功！');
    } catch (error: any) {
      message.error(error.response?.data?.message || '导出失败');
    }
  };

  const radarData = latestReport?.elementHeatmap
    ? {
        labels: Object.keys(latestReport.elementHeatmap).map(k => elementNames[k] || k),
        datasets: [
          {
            label: '热度指数',
            data: Object.values(latestReport.elementHeatmap),
            backgroundColor: 'rgba(114, 46, 209, 0.2)',
            borderColor: 'rgba(114, 46, 209, 1)',
            borderWidth: 2,
          },
        ],
      }
    : null;

  const borrowChartData = latestReport?.borrowCurve
    ? {
        labels: latestReport.borrowCurve.map(d => dayjs(d.date).format('MM/DD')),
        datasets: [
          {
            label: '借阅量',
            data: latestReport.borrowCurve.map(d => d.count),
            borderColor: '#1890ff',
            backgroundColor: 'rgba(24, 144, 255, 0.1)',
            tension: 0.4,
            fill: true,
          },
        ],
      }
    : null;

  const winRateData = latestReport?.competitionStats?.winRates
    ? {
        labels: Object.keys(latestReport.competitionStats.winRates).map(k => elementNames[k] || k),
        datasets: [
          {
            label: '胜率 (%)',
            data: Object.values(latestReport.competitionStats.winRates),
            backgroundColor: Object.keys(latestReport.competitionStats.winRates).map(k => elementColors[k] || '#667eea'),
          },
        ],
      }
    : null;

  const rarityData = latestReport?.knowledgeArchitecture?.byRarity
    ? {
        labels: Object.keys(latestReport.knowledgeArchitecture.byRarity).map(k => rarityNames[k] || k),
        datasets: [
          {
            label: '知识量',
            data: Object.values(latestReport.knowledgeArchitecture.byRarity),
            backgroundColor: ['#d9d9d9', '#52c41a', '#1890ff', '#722ed1', '#fa8c16', '#eb2f96'],
          },
        ],
      }
    : null;

  return (
    <div>
      <Card
        loading={loading}
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span>📊 运营报告</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <Select
                placeholder="选择周数"
                value={selectedWeek}
                onChange={(v) => { setSelectedWeek(v); loadWeekReport(v); }}
                style={{ width: 150 }}
              >
                {availableWeeks.map(w => (
                  <Option key={w} value={w}>第 {w} 周</Option>
                ))}
              </Select>
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                onClick={handleExportPDF}
                disabled={!latestReport}
              >
                导出 PDF
              </Button>
            </div>
          </div>
        }
      >
        {latestReport ? (
          <div>
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <h2 style={{ marginBottom: 8 }}>第 {latestReport.weekNumber} 周运营报告</h2>
              <p style={{ color: '#666' }}>
                {dayjs(latestReport.startDate).format('YYYY/MM/DD')} - {dayjs(latestReport.endDate).format('YYYY/MM/DD')}
              </p>
            </div>

            <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
              <Col xs={24} sm={8}>
                <Card>
                  <Statistic title="总用户数" value={latestReport.userGrowth?.totalUsers || 0} />
                </Card>
              </Col>
              <Col xs={24} sm={8}>
                <Card>
                  <Statistic
                    title="新增用户"
                    value={latestReport.userGrowth?.newUsers || 0}
                    valueStyle={{ color: '#52c41a' }}
                    prefix="+"
                  />
                </Card>
              </Col>
              <Col xs={24} sm={8}>
                <Card>
                  <Statistic
                    title="活跃用户"
                    value={latestReport.userGrowth?.activeUsers || 0}
                    valueStyle={{ color: '#1890ff' }}
                  />
                </Card>
              </Col>
            </Row>

            <Tabs defaultActiveKey="heatmap">
              <TabPane
                tab={
                  <span>
                    <BarChartOutlined /> 元素热度
                  </span>
                }
                key="heatmap"
              >
                <Row gutter={[16, 16]}>
                  <Col xs={24} lg={12}>
                    <Card title="📈 各元素知识热度雷达图">
                      {radarData && (
                        <Radar
                          data={radarData}
                          options={{
                            scales: {
                              r: { beginAtZero: true },
                            },
                          }}
                        />
                      )}
                    </Card>
                  </Col>
                  <Col xs={24} lg={12}>
                    <Card title="🔥 热度热力表">
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                        {Object.entries(latestReport.elementHeatmap || {}).map(([element, value]) => {
                          const maxValue = Math.max(...Object.values(latestReport.elementHeatmap || {}));
                          const intensity = (value as number) / maxValue;
                          const bgColor = `rgba(255, 77, 79, ${0.2 + intensity * 0.8})`;
                          return (
                            <div
                              key={element}
                              style={{
                                padding: 16,
                                borderRadius: 8,
                                backgroundColor: bgColor,
                                textAlign: 'center',
                                transition: 'all 0.3s',
                              }}
                            >
                              <div style={{ fontSize: 24, marginBottom: 4 }}>{elementEmojis[element]}</div>
                              <div style={{ fontSize: 12, color: '#fff', fontWeight: 'bold' }}>
                                {elementNames[element]}
                              </div>
                              <div style={{ fontSize: 16, color: '#fff', fontWeight: 'bold' }}>
                                {value as number}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </Card>
                  </Col>
                </Row>
              </TabPane>

              <TabPane
                tab={
                  <span>
                    <LineChartOutlined /> 借阅曲线
                  </span>
                }
                key="borrow"
              >
                <Row gutter={[16, 16]}>
                  <Col xs={24} lg={16}>
                    <Card title="📚 本周借阅量趋势">
                      {borrowChartData && (
                        <Line
                          data={borrowChartData}
                          options={{
                            responsive: true,
                            plugins: { legend: { position: 'top' } },
                            scales: { y: { beginAtZero: true } },
                          }}
                        />
                      )}
                    </Card>
                  </Col>
                  <Col xs={24} lg={8}>
                    <Card title="📊 借阅统计">
                      <List
                        size="small"
                        dataSource={[
                          { label: '总借阅次数', value: latestReport.borrowCurve?.reduce((sum, d) => sum + d.count, 0) || 0 },
                          { label: '日均借阅', value: Math.round((latestReport.borrowCurve?.reduce((sum, d) => sum + d.count, 0) || 0) / 7) },
                          { label: '最高日借阅', value: Math.max(...(latestReport.borrowCurve?.map(d => d.count) || [0])) },
                          { label: '最低日借阅', value: Math.min(...(latestReport.borrowCurve?.map(d => d.count) || [0])) },
                        ]}
                        renderItem={(item) => (
                          <List.Item>
                            <span>{item.label}</span>
                            <strong>{item.value}</strong>
                          </List.Item>
                        )}
                      />
                    </Card>
                  </Col>
                </Row>
              </TabPane>

              <TabPane
                tab={
                  <span>
                    <PieChartOutlined /> 竞赛统计
                  </span>
                }
                key="competition"
              >
                <Row gutter={[16, 16]}>
                  <Col xs={24} lg={12}>
                    <Card title="🏆 各元素系胜率">
                      {winRateData && (
                        <Bar
                          data={winRateData}
                          options={{
                            responsive: true,
                            plugins: { legend: { display: false } },
                            scales: { y: { beginAtZero: true, max: 100 } },
                          }}
                        />
                      )}
                    </Card>
                  </Col>
                  <Col xs={24} lg={12}>
                    <Card title="📈 竞赛数据汇总">
                      <Row gutter={[16, 16]}>
                        <Col xs={12}>
                          <Statistic
                            title="总比赛场次"
                            value={latestReport.competitionStats?.totalMatches || 0}
                            prefix="⚔️"
                          />
                        </Col>
                        <Col xs={12}>
                          <Statistic
                            title="参赛玩家数"
                            value={latestReport.competitionStats?.totalParticipants || 0}
                            prefix="👥"
                          />
                        </Col>
                        <Col xs={12}>
                          <Statistic
                            title="平均正确率"
                            value={latestReport.competitionStats?.avgAccuracy || 0}
                            suffix="%"
                            prefix="🎯"
                            valueStyle={{ color: '#1890ff' }}
                          />
                        </Col>
                        <Col xs={12}>
                          <Statistic
                            title="最高连击"
                            value={latestReport.competitionStats?.maxCombo || 0}
                            prefix="🔥"
                            valueStyle={{ color: '#fa8c16' }}
                          />
                        </Col>
                      </Row>
                    </Card>
                  </Col>
                </Row>
              </TabPane>

              <TabPane
                tab={
                  <span>
                    <FileTextOutlined /> 知识架构
                  </span>
                }
                key="architecture"
              >
                <Row gutter={[16, 16]}>
                  <Col xs={24} lg={12}>
                    <Card title="💎 各稀有度知识分布">
                      {rarityData && (
                        <Doughnut
                          data={rarityData}
                          options={{
                            responsive: true,
                            plugins: { legend: { position: 'right' } },
                          }}
                        />
                      )}
                    </Card>
                  </Col>
                  <Col xs={24} lg={12}>
                    <Card title="🏛️ 知识架构详情">
                      <List
                        size="small"
                        dataSource={[
                          { label: '总知识量', value: latestReport.knowledgeArchitecture?.totalKnowledge || 0 },
                          { label: '总藏书量', value: latestReport.knowledgeArchitecture?.totalBooks || 0 },
                          { label: '图书馆总数', value: latestReport.knowledgeArchitecture?.totalLibraries || 0 },
                          { label: '公会总数', value: latestReport.knowledgeArchitecture?.totalGuilds || 0 },
                          { label: '活跃书架', value: latestReport.knowledgeArchitecture?.activeShelves || 0 },
                          { label: '平均阅读效率', value: `${latestReport.knowledgeArchitecture?.avgReadingEfficiency || 0}%` },
                        ]}
                        renderItem={(item) => (
                          <List.Item>
                            <span>{item.label}</span>
                            <strong>{item.value}</strong>
                          </List.Item>
                        )}
                      />
                    </Card>
                  </Col>
                </Row>
              </TabPane>

              <TabPane
                tab={
                  <span>
                    <BarChartOutlined /> 系统性能
                  </span>
                }
                key="performance"
              >
                <Row gutter={[16, 16]}>
                  <Col xs={24} sm={8}>
                    <Card>
                      <Statistic
                        title="日均在线峰值"
                        value={latestReport.systemPerformance?.peakOnline || 0}
                        prefix="👥"
                        valueStyle={{ color: '#722ed1' }}
                      />
                    </Card>
                  </Col>
                  <Col xs={24} sm={8}>
                    <Card>
                      <Statistic
                        title="API平均响应"
                        value={latestReport.systemPerformance?.avgResponseTime || 0}
                        suffix="ms"
                        prefix="⚡"
                        valueStyle={{ color: '#52c41a' }}
                      />
                    </Card>
                  </Col>
                  <Col xs={24} sm={8}>
                    <Card>
                      <Statistic
                        title="系统可用性"
                        value={latestReport.systemPerformance?.uptime || 0}
                        suffix="%"
                        prefix="✅"
                        valueStyle={{ color: '#13c2c2' }}
                      />
                    </Card>
                  </Col>
                </Row>

                <Card title="📋 性能详情" style={{ marginTop: 16 }}>
                  <Table
                    size="small"
                    pagination={false}
                    dataSource={[
                      {
                        key: '1',
                        metric: 'Socket连接数峰值',
                        value: latestReport.systemPerformance?.peakConnections || 0,
                        unit: '',
                      },
                      {
                        key: '2',
                        metric: '对战并发峰值',
                        value: latestReport.systemPerformance?.peakBattles || 0,
                        unit: '场',
                      },
                      {
                        key: '3',
                        metric: '缓存命中率',
                        value: latestReport.systemPerformance?.cacheHitRate || 0,
                        unit: '%',
                      },
                      {
                        key: '4',
                        metric: '数据库查询平均耗时',
                        value: latestReport.systemPerformance?.avgDbQueryTime || 0,
                        unit: 'ms',
                      },
                    ]}
                    columns={[
                      { title: '指标', dataIndex: 'metric', key: 'metric' },
                      {
                        title: '数值',
                        dataIndex: 'value',
                        key: 'value',
                        align: 'right',
                        render: (text, record) => <strong>{text}{record.unit}</strong>,
                      },
                    ]}
                  />
                </Card>
              </TabPane>
            </Tabs>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#999' }}>
            <FileTextOutlined style={{ fontSize: 64, marginBottom: 16 }} />
            <p>暂无运营报告数据</p>
          </div>
        )}
      </Card>
    </div>
  );
}