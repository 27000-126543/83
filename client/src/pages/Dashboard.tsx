import { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Progress, List, Tag, Button } from 'antd';
import { BookOutlined, ThunderboltOutlined, TrophyOutlined, TeamOutlined } from '@ant-design/icons';
import { useAppStore } from '../store';
import { libraryAPI, bookAPI, battleAPI, leaderboardAPI } from '../api';
import type { Library, MagicBook, LeaderboardEntry } from '../types';

const elementColors: Record<string, string> = {
  fire: '#ff4d4f',
  ice: '#1890ff',
  lightning: '#faad14',
  earth: '#a0d911',
  wind: '#13c2c2',
  light: '#fadb14',
  dark: '#722ed1',
  arcane: '#eb2f96',
};

const elementNames: Record<string, string> = {
  fire: '火焰',
  ice: '冰霜',
  lightning: '雷电',
  earth: '大地',
  wind: '风暴',
  light: '光明',
  dark: '暗影',
  arcane: '奥术',
};

export default function DashboardPage() {
  const { user } = useAppStore();
  const [library, setLibrary] = useState<Library | null>(null);
  const [books, setBooks] = useState<MagicBook[]>([]);
  const [topPlayers, setTopPlayers] = useState<LeaderboardEntry[]>([]);
  const [battleStatus, setBattleStatus] = useState<any>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [libraryData, booksData, topData, battleData] = await Promise.all([
        libraryAPI.getMyLibrary().catch(() => null),
        bookAPI.getUserBooks(),
        leaderboardAPI.getTopPlayers(5),
        battleAPI.getStatus(),
      ]);
      setLibrary(libraryData);
      setBooks(booksData as MagicBook[]);
      setTopPlayers(topData as LeaderboardEntry[]);
      setBattleStatus(battleData);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    }
  };

  if (!user) return null;

  const expForNextLevel = 100 * Math.pow(1.5, user.level - 1);
  const expProgress = (user.experience / expForNextLevel) * 100;

  const elementStats = books.reduce((acc: any, book) => {
    acc[book.element] = (acc[book.element] || 0) + book.knowledgeValue;
    return acc;
  }, {});

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ marginBottom: 8 }}>欢迎回来，{user.username}！</h1>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="card-hover">
            <Statistic
              title="等级"
              value={user.level}
              prefix={<BookOutlined />}
              suffix={`/ ${Math.floor(user.level + 1)}`}
            />
            <Progress percent={Math.min(expProgress, 100)} size="small" />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="card-hover">
            <Statistic
              title="金币"
              value={user.gold}
              valueStyle={{ color: '#faad14' }}
              prefix="💰"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="card-hover">
            <Statistic
              title="积分"
              value={user.points}
              valueStyle={{ color: '#722ed1' }}
              prefix="⭐"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="card-hover">
            <Statistic
              title="声望"
              value={user.reputation}
              valueStyle={{ color: '#52c41a' }}
              prefix="🏆"
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={12}>
          <Card title="📚 我的图书馆" className="card-hover">
            {library ? (
              <div>
                <div style={{ marginBottom: 16 }}>
                  <h3 style={{ margin: 0 }}>{library.name}</h3>
                  <Tag color={library.style === 'classic' ? 'blue' : 'purple'}>
                    {library.style === 'classic' ? '古典风格' : '神秘风格'}
                  </Tag>
                </div>
                <Row gutter={16}>
                  <Col span={12}>
                    <Statistic title="藏书量" value={library.totalBooks} />
                  </Col>
                  <Col span={12}>
                    <Statistic title="知识总量" value={library.totalKnowledge.toLocaleString()} />
                  </Col>
                </Row>
                <div style={{ marginTop: 16 }}>
                  <div style={{ marginBottom: 8 }}>知识积累速度</div>
                  <Progress percent={library.knowledgePerSecond > 0 ? 100 : 0} />
                  <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                    {library.knowledgePerSecond.toFixed(2)} 知识/秒
                  </div>
                </div>
                <div style={{ marginTop: 16 }}>
                  <div style={{ marginBottom: 8 }}>阅读效率</div>
                  <Progress percent={library.readingEfficiency > 0 ? Math.min(library.readingEfficiency, 100) : 0} />
                  <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                    {(library.readingEfficiency || 0}%
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '40px 0' }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>📖</div>
                <p style={{ color: '#666', marginBottom: 16 }}>您还没有创建图书馆</p>
                <Button type="primary" onClick={() => window.location.href = '/library'}>
                  创建图书馆
                </Button>
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="⚡ 元素知识分布" className="card-hover">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
              {Object.entries(user.knowledge).map(([element, value]) => (
                <div
                  key={element}
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    background: `${elementColors[element]}15`,
                    borderLeft: `3px solid ${elementColors[element]}',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ color: elementColors[element], fontWeight: 'bold' }}>
                    {elementNames[element]}
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 'bold' }}>{(value as number).toLocaleString()}</div>
                </div>
              ))}
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="🏆 排行榜 TOP 5" className="card-hover">
            <List
              dataSource={topPlayers}
              renderItem={(item, index) => (
                <List.Item>
                  <List.Item.Meta
                    avatar={
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: '50%',
                        background: index === 0 ? '#faad14' : index === 1 ? '#bfbfbf' : index === 2 ? '#d48806' : '#d9d9d9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontWeight: 'bold',
                      }}
                    >
                      {index + 1}
                    </div>
                    }
                    title={item.username}
                    description={`${item.value.toLocaleString()} 积分`}
                  />
                  {item.change > 0 && <Tag color="green">↑{item.change}</Tag>}
                  {item.change < 0 && <Tag color="red">↓{Math.abs(item.change)}</Tag>}
                </List.Item>
              )}
            />
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="⚔️ 对战统计" className="card-hover">
            <Row gutter={16}>
              <Col span={12}>
                <Statistic
                  title="胜场"
                  value={user.stats?.battlesWon || 0}
                  valueStyle={{ color: '#52c41a' }}
                  prefix={<TrophyOutlined />}
                />
              </Col>
              <Col span={12}>
                <Statistic
                  title="败场"
                  value={user.stats?.battlesLost || 0}
                  valueStyle={{ color: '#ff4d4f' }}
                />
              </Col>
            </Row>
            <div style={{ marginTop: 16 }}>
              <div style={{ marginBottom: 8 }}>连胜</div>
              <div style={{ fontSize: 24, fontWeight: 'bold', color: '#fa8c16' }}>
                🔥 {user.stats?.currentStreak || 0} 连胜
              </div>
            </div>
            <div style={{ marginTop: 16 }}>
              <div style={{ marginBottom: 8 }}>技能等级</div>
              <Row gutter={8}>
                <Col span={8}>
                  <Tag color="purple">加速 Lv.{user.skills?.speedBoost || 1}</Tag>
                </Col>
                <Col span={8}>
                  <Tag color="red">干扰 Lv.{user.skills?.interference || 1}</Tag>
                </Col>
                <Col span={8}>
                  <Tag color="orange">暴击 Lv.{user.skills?.criticalHit || 1}</Tag>
                </Col>
              </Row>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
