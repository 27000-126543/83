import { useEffect, useState } from 'react';
import { Card, Tabs, List, Avatar, Tag, Row, Col, Statistic, Button } from 'antd';
import { TrophyOutlined, BookOutlined, ThunderboltOutlined, TeamOutlined } from '@ant-design/icons';
import { leaderboardAPI } from '../api';
import type { LeaderboardEntry } from '../types';

const { TabPane } = Tabs;

export default function LeaderboardPage() {
  const [playerOverall, setPlayerOverall] = useState<LeaderboardEntry[]>([]);
  const [playerKnowledge, setPlayerKnowledge] = useState<LeaderboardEntry[]>([]);
  const [playerCompetition, setPlayerCompetition] = useState<LeaderboardEntry[]>([]);
  const [guilds, setGuilds] = useState<LeaderboardEntry[]>([]);
  const [libraries, setLibraries] = useState<LeaderboardEntry[]>([]);
  const [userRank, setUserRank] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadLeaderboards();
  }, []);

  const loadLeaderboards = async () => {
    try {
      setLoading(true);
      const [overall, knowledge, competition, guildData, libraryData, rank] = await Promise.all([
        leaderboardAPI.getPlayerLeaderboard('overall'),
        leaderboardAPI.getPlayerLeaderboard('knowledge'),
        leaderboardAPI.getPlayerLeaderboard('competition'),
        leaderboardAPI.getGuildLeaderboard(),
        leaderboardAPI.getLibraryLeaderboard(),
        leaderboardAPI.getUserRank('overall').catch(() => null),
      ]);
      setPlayerOverall(overall as LeaderboardEntry[]);
      setPlayerKnowledge(knowledge as LeaderboardEntry[]);
      setPlayerCompetition(competition as LeaderboardEntry[]);
      setGuilds(guildData as LeaderboardEntry[]);
      setLibraries(libraryData as LeaderboardEntry[]);
      setUserRank(rank);
    } catch (error) {
      console.error('Failed to load leaderboards:', error);
    } finally {
      setLoading(false);
    }
  };

  const getRankColor = (rank: number) => {
    if (rank === 1) return '#faad14';
    if (rank === 2) return '#bfbfbf';
    if (rank === 3) return '#d48806';
    return '#666';
  };

  const getRankBg = (rank: number) => {
    if (rank === 1) return 'linear-gradient(135deg, #fff7e6, #ffe7ba)';
    if (rank === 2) return 'linear-gradient(135deg, #fafafa, #e8e8e8)';
    if (rank === 3) return 'linear-gradient(135deg, #fff7e6, #ffd591)';
    return 'white';
  };

  const renderRankItem = (item: LeaderboardEntry, type: string) => (
    <List.Item
      style={{
        background: getRankBg(item.rank),
        borderRadius: 8,
        marginBottom: 8,
        padding: '12px 16px',
      }}
    >
      <List.Item.Meta
        avatar={
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: getRankColor(item.rank),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              fontWeight: 'bold',
              fontSize: 16,
            }}
          >
            {item.rank}
          </div>
        }
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar src={item.avatar} size="small">
                {item.username?.charAt(0)}
              </Avatar>
              <span style={{ fontWeight: 'bold' }}>{item.username}</span>
              {item.change > 0 && <Tag color="green">↑{item.change}</Tag>}
              {item.change < 0 && <Tag color="red">↓{Math.abs(item.change)}</Tag>}
              {item.change === 0 && <Tag color="default">-</Tag>}
            </span>
            <span style={{ color: '#722ed1', fontWeight: 'bold', fontSize: 18 }}>
              {item.value.toLocaleString()}
            </span>
          </div>
        }
        description={
          <div style={{ fontSize: 12, color: '#666' }}>
            {type === 'library' && item.libraryName && (
              <span>📚 {item.libraryName}</span>
            )}
          </div>
        }
      />
    </List.Item>
  );

  return (
    <div>
      {userRank && (
        <Card style={{ marginBottom: 24 }}>
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={8}>
              <Statistic
                title="我的综合排名"
                value={userRank.overall?.rank || '-'}
                suffix={`/ ${userRank.overall?.total || '-'}`}
                valueStyle={{ color: '#722ed1' }}
              />
            </Col>
            <Col xs={24} sm={8}>
              <Statistic
                title="知识总量排名"
                value={userRank.knowledge?.rank || '-'}
                suffix={`/ ${userRank.knowledge?.total || '-'}`}
                valueStyle={{ color: '#1890ff' }}
              />
            </Col>
            <Col xs={24} sm={8}>
              <Statistic
                title="竞赛积分排名"
                value={userRank.competition?.rank || '-'}
                suffix={`/ ${userRank.competition?.total || '-'}`}
                valueStyle={{ color: '#fa8c16' }}
              />
            </Col>
          </Row>
        </Card>
      )}

      <Card loading={loading} title="🏆 排行榜">
        <Tabs defaultActiveKey="overall">
          <TabPane
            tab={
              <span>
                <TrophyOutlined /> 综合排行
              </span>
            }
            key="overall"
          >
            <List
              dataSource={playerOverall}
              renderItem={(item) => renderRankItem(item, 'player')}
            />
          </TabPane>

          <TabPane
            tab={
              <span>
                <BookOutlined /> 知识总量
              </span>
            }
            key="knowledge"
          >
            <List
              dataSource={playerKnowledge}
              renderItem={(item) => renderRankItem(item, 'player')}
            />
          </TabPane>

          <TabPane
            tab={
              <span>
                <ThunderboltOutlined /> 竞赛积分
              </span>
            }
            key="competition"
          >
            <List
              dataSource={playerCompetition}
              renderItem={(item) => renderRankItem(item, 'player')}
            />
          </TabPane>

          <TabPane
            tab={
              <span>
                <TeamOutlined /> 公会排行
              </span>
            }
            key="guilds"
          >
            <List
              dataSource={guilds}
              renderItem={(item) => (
                <List.Item
                  style={{
                    background: getRankBg(item.rank),
                    borderRadius: 8,
                    marginBottom: 8,
                    padding: '12px 16px',
                  }}
                >
                  <List.Item.Meta
                    avatar={
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: '50%',
                          background: getRankColor(item.rank),
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'white',
                          fontWeight: 'bold',
                          fontSize: 16,
                        }}
                      >
                        {item.rank}
                      </div>
                    }
                    title={
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 'bold' }}>🏰 {item.username}</span>
                        <span style={{ color: '#722ed1', fontWeight: 'bold', fontSize: 18 }}>
                          {item.value.toLocaleString()}
                        </span>
                      </div>
                    }
                  />
                </List.Item>
              )}
            />
          </TabPane>

          <TabPane
            tab={
              <span>
                📚 图书馆排行
              </span>
            }
            key="libraries"
          >
            <List
              dataSource={libraries}
              renderItem={(item) => renderRankItem(item, 'library')}
            />
          </TabPane>
        </Tabs>
      </Card>
    </div>
  );
}
