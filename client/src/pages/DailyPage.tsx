import { useEffect, useState } from 'react';
import { Card, Button, Tag, List, message, Progress, Tabs, Statistic, Row, Col } from 'antd';
import { QuestionCircleOutlined, UserOutlined, FileTextOutlined, CheckOutlined, GiftOutlined } from '@ant-design/icons';
import { useAppStore } from '../store';
import { dailyAPI, bookAPI } from '../api';
import type { DailyEvent } from '../types';

const { TabPane } = Tabs;

const elementEmojis: Record<string, string> = {
  fire: '🔥', ice: '❄️', lightning: '⚡', earth: '🌍',
  wind: '🌪️', light: '☀️', dark: '🌑', arcane: '✨',
};

const rarityNames: Record<string, string> = {
  common: '普通', uncommon: '优秀', rare: '稀有',
  epic: '史诗', legendary: '传说', mythic: '神话',
};

export default function DailyPage() {
  const { user } = useAppStore();
  const [todayEvent, setTodayEvent] = useState<DailyEvent | null>(null);
  const [eventHistory, setEventHistory] = useState<DailyEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [fragments, setFragments] = useState<any[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [eventData, historyData, fragmentsData] = await Promise.all([
        dailyAPI.getTodayEvent().catch(() => null),
        dailyAPI.getHistory().catch(() => []),
        bookAPI.getUserBooks().catch(() => []),
      ]);
      setTodayEvent(eventData as DailyEvent);
      setEventHistory(historyData as DailyEvent[]);
      setFragments((fragmentsData as any[]).filter((b: any) => b.isFragment));
    } catch (error) {
      console.error('Failed to load daily events:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerQuestion = async (answerIndex: number) => {
    if (!todayEvent || selectedAnswer !== null) return;

    setSelectedAnswer(answerIndex);
    const answer = todayEvent.question!.options[answerIndex];

    try {
      const result: any = await dailyAPI.answerQuestion(todayEvent._id, answer);
      setIsCorrect(result.correct);
      setShowResult(true);

      setTimeout(() => {
        message.success(
          result.correct
            ? `🎉 回答正确！获得 ${result.experienceGained} 经验, ${result.pointsGained} 积分`
            : `😔 回答错误！声望 -${result.reputationLost}`
        );
        loadData();
        setSelectedAnswer(null);
        setShowResult(false);
      }, 2000);
    } catch (error: any) {
      message.error(error.response?.data?.message || '提交失败');
      setSelectedAnswer(null);
    }
  };

  const handleHelpVisitor = async () => {
    if (!todayEvent) return;
    try {
      const result: any = await dailyAPI.helpVisitor(todayEvent._id);
      message.success(`🤝 帮助成功！获得 ${result.goldGained} 金币, ${result.reputationGained} 声望`);
      loadData();
    } catch (error: any) {
      message.error(error.response?.data?.message || '帮助失败');
    }
  };

  const handleCollectFragment = async () => {
    if (!todayEvent) return;
    try {
      await dailyAPI.collectFragment(todayEvent._id);
      message.success('📜 残页收集成功！');
      loadData();
    } catch (error: any) {
      message.error(error.response?.data?.message || '收集失败');
    }
  };

  const handleSynthesizeEvent = async () => {
    if (!todayEvent || !todayEvent.fragment) return;

    const matchingFragments = fragments.filter(
      (f) =>
        f.element === todayEvent!.fragment!.element &&
        f.rarity === todayEvent!.fragment!.currentPieces >= 1 ? todayEvent!.fragment!.element : todayEvent!.fragment!.element
    );

    if (matchingFragments.length < 3) {
      message.warning(`需要 3 张 ${elementEmojis[todayEvent.fragment.element]} ${rarityNames[todayEvent.fragment.element as any]} 残页才能合成`);
      return;
    }

    try {
      await dailyAPI.synthesizeFragmentEvent(
        todayEvent._id,
        matchingFragments.slice(0, 3).map((f) => f._id)
      );
      message.success('✨ 合成成功！获得完整魔法书！');
      loadData();
    } catch (error: any) {
      message.error(error.response?.data?.message || '合成失败');
    }
  };

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'question': return <QuestionCircleOutlined style={{ fontSize: 48, color: '#1890ff' }} />;
      case 'visitor': return <UserOutlined style={{ fontSize: 48, color: '#52c41a' }} />;
      case 'fragment': return <FileTextOutlined style={{ fontSize: 48, color: '#722ed1' }} />;
      default: return <GiftOutlined style={{ fontSize: 48 }} />;
    }
  };

  const getEventTitle = (type: string) => {
    switch (type) {
      case 'question': return '📝 学识问答';
      case 'visitor': return '👤 神秘访客';
      case 'fragment': return '📜 稀有残页';
      default: return '✨ 每日事件';
    }
  };

  const canDoEvent = todayEvent?.status === 'pending';
  const eventCompleted = todayEvent?.status === 'completed';
  const eventFailed = todayEvent?.status === 'failed';

  return (
    <div>
      <Card
        title="🎯 今日事件"
        loading={loading}
        extra={
          <span style={{ color: '#666' }}>
            每天 00:00 刷新 · 已完成 {eventHistory.filter(e => e.status === 'completed').length} 天
          </span>
        }
      >
        {todayEvent ? (
          <div>
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <div style={{ marginBottom: 16 }}>
                {getEventIcon(todayEvent.type)}
              </div>
              <h2 style={{ marginBottom: 8 }}>{getEventTitle(todayEvent.type)}</h2>
              {eventCompleted && <Tag color="green">✅ 已完成</Tag>}
              {eventFailed && <Tag color="red">❌ 已失败</Tag>}
              {canDoEvent && <Tag color="blue">⏳ 待完成</Tag>}
            </div>

            {todayEvent.type === 'question' && todayEvent.question && (
              <div className="question-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                  <Tag className={`element-${todayEvent.question.element}`}>
                    {elementEmojis[todayEvent.question.element]} 难度: {todayEvent.question.difficulty}
                  </Tag>
                  <Tag color="gold">
                    奖励: +{10 * todayEvent.question.difficulty} 经验, +{5 * todayEvent.question.difficulty} 积分
                  </Tag>
                </div>
                <div className="question-text">{todayEvent.question.question}</div>
                <div>
                  {todayEvent.question.options.map((option, index) => (
                    <button
                      key={index}
                      className={`option-btn ${selectedAnswer === index ? (showResult ? (isCorrect ? 'correct' : 'wrong') : '') : ''}`}
                      disabled={!canDoEvent || selectedAnswer !== null}
                      onClick={() => handleAnswerQuestion(index)}
                    >
                      {String.fromCharCode(65 + index)}. {option}
                    </button>
                  ))}
                </div>
                {showResult && (
                  <div style={{ marginTop: 16, textAlign: 'center', fontSize: 18, fontWeight: 'bold' }}>
                    {isCorrect ? (
                      <span style={{ color: '#52c41a' }}>🎉 回答正确！</span>
                    ) : (
                      <span style={{ color: '#ff4d4f' }}>😔 回答错误！</span>
                    )}
                  </div>
                )}
              </div>
            )}

            {todayEvent.type === 'visitor' && todayEvent.visitor && (
              <Card>
                <Row gutter={[16, 16]}>
                  <Col xs={24} sm={8} style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 64, marginBottom: 8 }}>🧙</div>
                    <div style={{ fontWeight: 'bold', fontSize: 16 }}>{todayEvent.visitor.name}</div>
                  </Col>
                  <Col xs={24} sm={16}>
                    <p style={{ fontSize: 16, lineHeight: 1.8, marginBottom: 16 }}>
                      "{todayEvent.visitor.request}"
                    </p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <Tag color="gold">💰 奖励: {todayEvent.visitor.reward.gold} 金币</Tag>
                      <Tag color="green">⭐ 声望: +{todayEvent.visitor.reward.reputation}</Tag>
                    </div>
                    <div style={{ marginTop: 24 }}>
                      <Button
                        type="primary"
                        size="large"
                        icon={<CheckOutlined />}
                        onClick={handleHelpVisitor}
                        disabled={!canDoEvent}
                      >
                        提供帮助
                      </Button>
                    </div>
                  </Col>
                </Row>
              </Card>
            )}

            {todayEvent.type === 'fragment' && todayEvent.fragment && (
              <Card>
                <Row gutter={[16, 16]}>
                  <Col xs={24} sm={8} style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 64, marginBottom: 8 }}>
                      {elementEmojis[todayEvent.fragment.element]}
                    </div>
                    <Tag color="purple" style={{ fontSize: 14 }}>
                      {todayEvent.fragment.bookTitle}
                    </Tag>
                  </Col>
                  <Col xs={24} sm={16}>
                    <h3 style={{ marginBottom: 16 }}>稀有书卷残页</h3>
                    <p style={{ color: '#666', marginBottom: 16 }}>
                      收集足够的残页可以合成完整的魔法书籍！
                    </p>
                    <div style={{ marginBottom: 16 }}>
                      <div style={{ marginBottom: 8 }}>
                        收集进度: {todayEvent.fragment.currentPieces} / {todayEvent.fragment.requiredPieces}
                      </div>
                      <Progress
                        percent={(todayEvent.fragment.currentPieces / todayEvent.fragment.requiredPieces) * 100}
                        size="small"
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
                      <Tag className={`element-${todayEvent.fragment.element}`}>
                        {elementEmojis[todayEvent.fragment.element]} {todayEvent.fragment.element}
                      </Tag>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Button
                        type="primary"
                        icon={<FileTextOutlined />}
                        onClick={handleCollectFragment}
                        disabled={!canDoEvent}
                      >
                        收集残页
                      </Button>
                      <Button
                        icon={<CheckOutlined />}
                        onClick={handleSynthesizeEvent}
                        disabled={todayEvent.fragment.currentPieces < 3}
                      >
                        合成书籍
                      </Button>
                    </div>
                  </Col>
                </Row>
              </Card>
            )}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#666' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>✨</div>
            <p>今日事件还未刷新，请稍后再来</p>
          </div>
        )}
      </Card>

      <Card title="📊 历史记录" style={{ marginTop: 24 }}>
        <Tabs defaultActiveKey="all">
          <TabPane tab="全部" key="all">
            <List
              dataSource={eventHistory.slice(0, 20)}
              renderItem={(event) => (
                <List.Item>
                  <List.Item.Meta
                    avatar={
                      <div style={{ fontSize: 24 }}>
                        {event.type === 'question' ? '📝' : event.type === 'visitor' ? '👤' : '📜'}
                      </div>
                    }
                    title={
                      <span>
                        {getEventTitle(event.type)}
                        <Tag
                          color={event.status === 'completed' ? 'green' : event.status === 'failed' ? 'red' : 'default'}
                          style={{ marginLeft: 8 }}
                        >
                          {event.status === 'completed' ? '成功' : event.status === 'failed' ? '失败' : '进行中'}
                        </Tag>
                      </span>
                    }
                    description={new Date(event.createdAt).toLocaleString()}
                  />
                </List.Item>
              )}
            />
          </TabPane>
        </Tabs>
      </Card>
    </div>
  );
}
