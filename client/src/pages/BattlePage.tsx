import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Card, Button, Row, Col, Tag, Progress, message, Modal, List, Statistic, Avatar } from 'antd';
import { PlayCircleOutlined, ThunderboltOutlined, CloseOutlined, ClockCircleOutlined, TrophyOutlined } from '@ant-design/icons';
import { useAppStore } from '../store';
import { getSocket } from '../socket';
import { battleAPI, userAPI } from '../api';
import type { Battle, Question, SkillType } from '../types';

const elementEmojis: Record<string, string> = {
  fire: '🔥',
  ice: '❄️',
  lightning: '⚡',
  earth: '🌍',
  wind: '🌪️',
  light: '☀️',
  dark: '🌑',
  arcane: '✨',
};

export default function BattlePage() {
  const { id } = useParams();
  const { user } = useAppStore();
  const [battle, setBattle] = useState<Battle | null>(null);
  const [matching, setMatching] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [resultCorrect, setResultCorrect] = useState(false);
  const [combo, setCombo] = useState(0);
  const [battleHistory, setBattleHistory] = useState<any[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const socket = getSocket();

  useEffect(() => {
    if (id) {
      loadBattle(id);
    } else {
      loadHistory();
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [id]);

  useEffect(() => {
    if (!socket) return;

    socket.on('matchmaking:matched', (data: any) => {
      setMatching(false);
      message.success('匹配成功！');
      setTimeout(() => {
        window.location.href = `/battle/${data.battleId}`;
      }, 1000);
    });

    socket.on('matchmaking:waiting', () => {
      setMatching(true);
    });

    socket.on('matchmaking:cancelled', () => {
      setMatching(false);
    });

    socket.on('matchmaking:timeout', () => {
      setMatching(false);
      message.warning('匹配超时');
    });

    socket.on('battle:answer:result', (data: any) => {
      setResultCorrect(data.isCorrect);
      setShowResult(true);
      setCombo(data.combo);
      
      setTimeout(() => {
        setShowResult(false);
        setSelectedAnswer(null);
        if (battle) {
          setBattle({
            ...battle,
            currentQuestionIndex: battle.currentQuestionIndex + 1,
            [data.userId === battle.player1.userId ? 'player1' : 'player2']: {
              ...[data.userId === battle.player1.userId ? 'player1' : 'player2'],
              score: data.newScore,
            },
          } as any);
        }
      }, 1500);
    });

    socket.on('battle:skill:used', (data: any) => {
      message.info(`${data.skillType === 'speedBoost' ? '⚡ 加速' : data.skillType === 'interference' ? '💫 干扰' : '💥 暴击'} 技能已使用！`);
    });

    socket.on('battle:debuff', (data: any) => {
      message.warning(`你被施加了 ${data.skillType} 效果！`);
    });

    socket.on('battle:timer', (data: any) => {
      setTimeLeft(data.timeLeft);
    });

    socket.on('battle:ended', (data: any) => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      message.success(`对战结束！比分 ${data.finalScores.player1} : ${data.finalScores.player2}`);
      loadBattle(id!);
    });

    socket.on('battle:forfeited', (data: any) => {
      message.warning(`${data.reason === 'disconnected' ? '对手已断开连接' : '对手已投降'}，你获胜了！`);
    });

    return () => {
      socket.off('matchmaking:matched');
      socket.off('matchmaking:waiting');
      socket.off('matchmaking:cancelled');
      socket.off('matchmaking:timeout');
      socket.off('battle:answer:result');
      socket.off('battle:skill:used');
      socket.off('battle:debuff');
      socket.off('battle:timer');
      socket.off('battle:ended');
      socket.off('battle:forfeited');
    };
  }, [socket, battle, id]);

  const loadBattle = async (battleId: string) => {
    try {
      const data = await battleAPI.getBattle(battleId);
      setBattle(data as Battle);
      if ((data as Battle).status === 'in_progress') {
        setTimeLeft((data as Battle).duration);
        socket?.emit('battle:join', { battleId });
        startTimer();
      }
    } catch (error) {
      console.error('Failed to load battle:', error);
    }
  };

  const loadHistory = async () => {
    try {
      const data = await battleAPI.getHistory();
      setBattleHistory(data as any[]);
    } catch (error) {
      console.error('Failed to load history:', error);
    }
  };

  const startTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleFindMatch = async (battleType: string) => {
    try {
      setMatching(true);
      socket?.emit('matchmaking:join', { battleType });
    } catch (error: any) {
      setMatching(false);
      message.error(error.response?.data?.message || '匹配失败');
    }
  };

  const handleCancelMatch = () => {
    socket?.emit('matchmaking:cancel');
    setMatching(false);
  };

  const handleAnswer = (question: Question, answerIndex: number) => {
    if (!battle || selectedAnswer !== null || !user) return;

    setSelectedAnswer(answerIndex);
    socket?.emit('battle:answer', {
      battleId: battle.battleId,
      questionId: question.id,
      answer: question.options[answerIndex],
      timeTaken: 5,
    });
  };

  const handleUseSkill = (skillType: SkillType) => {
    if (!battle || !user) return;

    const playerKey = battle.player1.userId.toString() === user._id ? 'player1' : 'player2';
    const player = battle[playerKey];

    if (player.skills[skillType].used) {
      message.warning('该技能已使用');
      return;
    }

    if (player.skills[skillType].cooldown > 0) {
      message.warning('技能冷却中');
      return;
    }

    socket?.emit('battle:skill', {
      battleId: battle.battleId,
      skillType,
    });
  };

  const handleForfeit = () => {
    if (!battle) return;
    Modal.confirm({
      title: '确认投降',
      content: '投降将判负，确定要投降吗？',
      onOk: () => {
        socket?.emit('battle:forfeit', { battleId: battle.battleId });
      },
    });
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (id && battle) {
    const isPlayer1 = battle.player1.userId.toString() === user?._id;
    const myPlayer = isPlayer1 ? battle.player1 : battle.player2;
    const opponent = isPlayer1 ? battle.player2 : battle.player1;
    const currentQuestion = battle.questions[battle.currentQuestionIndex];
    const isBattleActive = battle.status === 'in_progress';
    const isBattleEnded = battle.status === 'completed';

    return (
      <div>
        <div className={`battle-timer ${timeLeft <= 30 ? 'warning' : ''}`}>
          <ClockCircleOutlined /> {formatTime(timeLeft)}
        </div>

        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={24} sm={12}>
            <div className="score-card" style={{ border: isPlayer1 && isBattleActive ? '3px solid #52c41a' : 'none' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Avatar size={48} src={myPlayer.avatar}>
                  {myPlayer.username.charAt(0)}
                </Avatar>
                <div style={{ flex: 1 }}>
                  <div className="player-name">{myPlayer.username} (你)</div>
                  <div className="player-score">{myPlayer.score}</div>
                  <div className="player-stats">
                    正确率: {myPlayer.totalAnswers > 0 ? ((myPlayer.correctAnswers / myPlayer.totalAnswers) * 100).toFixed(1) : 0}%
                    · 连击: {myPlayer.combo}
                  </div>
                </div>
              </div>
            </div>
          </Col>
          <Col xs={24} sm={12}>
            <div className="score-card" style={{ border: !isPlayer1 && isBattleActive ? '3px solid #ff4d4f' : 'none' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Avatar size={48} src={opponent.avatar}>
                  {opponent.username.charAt(0)}
                </Avatar>
                <div style={{ flex: 1 }}>
                  <div className="player-name">{opponent.username}</div>
                  <div className="player-score" style={{ color: '#ff4d4f' }}>{opponent.score}</div>
                  <div className="player-stats">
                    正确率: {opponent.totalAnswers > 0 ? ((opponent.correctAnswers / opponent.totalAnswers) * 100).toFixed(1) : 0}%
                    · 连击: {opponent.combo}
                  </div>
                </div>
              </div>
            </div>
          </Col>
        </Row>

        {combo >= 3 && (
          <div className="combo-display">
            🔥 {combo} 连击！
          </div>
        )}

        {isBattleActive && currentQuestion && (
          <div className="question-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Tag color="blue">第 {battle.currentQuestionIndex + 1} / {battle.questions.length} 题</Tag>
              <Tag className={`element-${currentQuestion.element}`}>
                {elementEmojis[currentQuestion.element]} 难度: {currentQuestion.difficulty}
              </Tag>
            </div>
            <div className="question-text">{currentQuestion.question}</div>
            <div>
              {currentQuestion.options.map((option, index) => (
                <button
                  key={index}
                  className={`option-btn ${selectedAnswer === index ? (showResult ? (resultCorrect ? 'correct' : 'wrong') : '') : ''}`}
                  disabled={selectedAnswer !== null}
                  onClick={() => handleAnswer(currentQuestion, index)}
                >
                  {String.fromCharCode(65 + index)}. {option}
                </button>
              ))}
            </div>
          </div>
        )}

        {isBattleActive && (
          <Card title="⚡ 技能" style={{ marginTop: 24 }}>
            <Row gutter={16}>
              <Col xs={24} sm={8}>
                <button
                  className="skill-btn skill-speed"
                  disabled={myPlayer.skills.speedBoost.used || myPlayer.skills.speedBoost.cooldown > 0}
                  onClick={() => handleUseSkill('speedBoost')}
                  style={{ width: '100%' }}
                >
                  ⚡ 加速 Lv.{user?.skills.speedBoost || 1}
                  <div style={{ fontSize: 12, opacity: 0.9 }}>
                    {myPlayer.skills.speedBoost.used ? '已使用' : myPlayer.skills.speedBoost.cooldown > 0 ? `冷却 ${myPlayer.skills.speedBoost.cooldown}s` : '答题时间+5s'}
                  </div>
                </button>
              </Col>
              <Col xs={24} sm={8}>
                <button
                  className="skill-btn skill-interference"
                  disabled={myPlayer.skills.interference.used || myPlayer.skills.interference.cooldown > 0}
                  onClick={() => handleUseSkill('interference')}
                  style={{ width: '100%' }}
                >
                  💫 干扰 Lv.{user?.skills.interference || 1}
                  <div style={{ fontSize: 12, opacity: 0.9 }}>
                    {myPlayer.skills.interference.used ? '已使用' : myPlayer.skills.interference.cooldown > 0 ? `冷却 ${myPlayer.skills.interference.cooldown}s` : '对手-20%正确率'}
                  </div>
                </button>
              </Col>
              <Col xs={24} sm={8}>
                <button
                  className="skill-btn skill-critical"
                  disabled={myPlayer.skills.criticalHit.used || myPlayer.skills.criticalHit.cooldown > 0}
                  onClick={() => handleUseSkill('criticalHit')}
                  style={{ width: '100%' }}
                >
                  💥 暴击 Lv.{user?.skills.criticalHit || 1}
                  <div style={{ fontSize: 12, opacity: 0.9 }}>
                    {myPlayer.skills.criticalHit.used ? '已使用' : myPlayer.skills.criticalHit.cooldown > 0 ? `冷却 ${myPlayer.skills.criticalHit.cooldown}s` : '下题x3分数'}
                  </div>
                </button>
              </Col>
            </Row>
            <div style={{ marginTop: 16, textAlign: 'center' }}>
              <Button danger icon={<CloseOutlined />} onClick={handleForfeit}>
                投降
              </Button>
            </div>
          </Card>
        )}

        {isBattleEnded && (
          <Card className="glow-effect" style={{ textAlign: 'center', padding: '40px 0' }}>
            <div style={{ fontSize: 64, marginBottom: 16 }}>
              {battle.winner?.toString() === user?._id ? '🏆' : '😔'}
            </div>
            <h2 style={{ marginBottom: 8 }}>
              {battle.winner?.toString() === user?._id ? '恭喜获胜！' : '再接再厉！'}
            </h2>
            <p style={{ color: '#666', marginBottom: 24 }}>
              最终比分 {battle.player1.score} : {battle.player2.score}
            </p>
            <Row gutter={16}>
              <Col span={12}>
                <Statistic title="获得经验" value={battle.winner?.toString() === user?._id ? 100 : 50} />
              </Col>
              <Col span={12}>
                <Statistic title="获得积分" value={battle.winner?.toString() === user?._id ? 50 : 20} />
              </Col>
            </Row>
            <div style={{ marginTop: 24 }}>
              <Button type="primary" size="large" onClick={() => window.location.href = '/battle'}>
                再来一局
              </Button>
            </div>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div>
      <Card
        title="⚔️ 学术竞赛"
        extra={
          <span style={{ color: '#666' }}>
            每周末开放周赛，根据知识储备自动匹配对手
          </span>
        }
      >
        {matching ? (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <div style={{ fontSize: 64, marginBottom: 16, animation: 'pulse 1s infinite' }}>
              <ThunderboltOutlined />
            </div>
            <h2 style={{ marginBottom: 8 }}>正在匹配对手...</h2>
            <p style={{ color: '#666', marginBottom: 24 }}>请稍候，正在为您寻找实力相当的对手</p>
            <Button danger onClick={handleCancelMatch}>取消匹配</Button>
          </div>
        ) : (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 32 }}>
              <Card className="card-hover" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>⚡</div>
                <h3 style={{ marginBottom: 8 }}>日常练习</h3>
                <p style={{ color: '#666', marginBottom: 16, fontSize: 13 }}>随时可玩，获得经验和积分</p>
                <Button type="primary" icon={<PlayCircleOutlined />} onClick={() => handleFindMatch('daily')} block>
                  开始匹配
                </Button>
              </Card>
              <Card className="card-hover" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>🏆</div>
                <h3 style={{ marginBottom: 8 }}>排位赛</h3>
                <p style={{ color: '#666', marginBottom: 16, fontSize: 13 }}>提升排行榜排名</p>
                <Button type="primary" icon={<PlayCircleOutlined />} onClick={() => handleFindMatch('ranked')} block>
                  开始匹配
                </Button>
              </Card>
              <Card className="card-hover" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>🎯</div>
                <h3 style={{ marginBottom: 8 }}>每周竞赛</h3>
                <p style={{ color: '#666', marginBottom: 16, fontSize: 13 }}>周末开放，赢取限定书卷</p>
                <Button type="primary" icon={<PlayCircleOutlined />} onClick={() => handleFindMatch('weekly')} block>
                  开始匹配
                </Button>
              </Card>
              <Card className="card-hover" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>👥</div>
                <h3 style={{ marginBottom: 8 }}>友谊赛</h3>
                <p style={{ color: '#666', marginBottom: 16, fontSize: 13 }}>邀请好友切磋</p>
                <Button type="primary" icon={<PlayCircleOutlined />} onClick={() => handleFindMatch('friendly')} block>
                  开始匹配
                </Button>
              </Card>
            </div>

            <Card title="📊 对战历史">
              <List
                dataSource={battleHistory}
                renderItem={(item: any) => {
                  const isWinner = item.winner?.toString() === user?._id;
                  const isPlayer1 = item.player1.userId.toString() === user?._id;
                  const myScore = isPlayer1 ? item.player1.score : item.player2.score;
                  const oppScore = isPlayer1 ? item.player2.score : item.player1.score;

                  return (
                    <List.Item
                      actions={[
                        <Button type="link" onClick={() => window.location.href = `/battle/${item.battleId}`}>
                          查看详情
                        </Button>,
                      ]}
                    >
                      <List.Item.Meta
                        avatar={
                          <div
                            style={{
                              width: 40,
                              height: 40,
                              borderRadius: '50%',
                              background: isWinner ? '#52c41a' : '#ff4d4f',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: 'white',
                              fontWeight: 'bold',
                            }}
                          >
                            {isWinner ? 'W' : 'L'}
                          </div>
                        }
                        title={
                          <span>
                            {isWinner ? <Tag color="green">胜利</Tag> : <Tag color="red">失败</Tag>}
                            <span style={{ marginLeft: 8 }}>{item.type === 'daily' ? '日常练习' : item.type === 'ranked' ? '排位赛' : item.type === 'weekly' ? '周赛' : '友谊赛'}</span>
                          </span>
                        }
                        description={`${myScore} : ${oppScore} · ${new Date(item.startTime || item.createdAt).toLocaleString()}`}
                      />
                    </List.Item>
                  );
                }}
              />
            </Card>
          </div>
        )}
      </Card>
    </div>
  );
}
