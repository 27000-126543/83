import { useEffect, useState } from 'react';
import { Card, Row, Col, Statistic, Progress, Button, Tabs, Tag, Avatar, Modal, Form, Input, message, List, Tooltip } from 'antd';
import { UserOutlined, BookOutlined, TrophyOutlined, ThunderboltOutlined, EditOutlined, SafetyOutlined } from '@ant-design/icons';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, RadialLinearScale, PointElement, LineElement, Filler } from 'chart.js';
import { Radar } from 'react-chartjs-2';
import { authAPI, userAPI, bookAPI } from '../api';
import { useStore } from '../store';
import type { User, MagicBook, ElementType, SkillType } from '../types';
import dayjs from 'dayjs';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, RadialLinearScale, PointElement, LineElement, Filler);

const { TabPane } = Tabs;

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

const skillNames: Record<string, string> = {
  speedBoost: '⚡ 加速',
  interference: '🌀 干扰',
  criticalHit: '💥 暴击',
};

const skillDescriptions: Record<string, string> = {
  speedBoost: '提升答题速度，减少1秒读题时间',
  interference: '干扰对手，使其下一题读题时间+2秒',
  criticalHit: '下次正确答题获得双倍积分',
};

export default function ProfilePage() {
  const { user, setUser } = useStore();
  const [profile, setProfile] = useState<User | null>(null);
  const [userBooks, setUserBooks] = useState<MagicBook[]>([]);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const [passwordForm] = Form.useForm();

  useEffect(() => {
    if (user?._id) {
      loadProfile();
      loadBooks();
    }
  }, [user?._id]);

  const loadProfile = async () => {
    try {
      const data = await userAPI.getProfile(user!._id);
      setProfile(data as User);
    } catch (error) {
      console.error('Failed to load profile:', error);
    }
  };

  const loadBooks = async () => {
    try {
      const data = await bookAPI.getUserBooks();
      setUserBooks(data as MagicBook[]);
    } catch (error) {
      console.error('Failed to load books:', error);
    }
  };

  const getExpForLevel = (level: number) => {
    return Math.floor(100 * Math.pow(1.5, level - 1));
  };

  const handleUpdateProfile = async (values: any) => {
    try {
      setLoading(true);
      const data = await authAPI.updateProfile(values);
      setUser(data as User);
      setProfile(data as User);
      setEditModalVisible(false);
      message.success('个人信息更新成功！');
      form.resetFields();
    } catch (error: any) {
      message.error(error.response?.data?.message || '更新失败');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (values: any) => {
    try {
      setLoading(true);
      await authAPI.changePassword(values);
      setPasswordModalVisible(false);
      message.success('密码修改成功！');
      passwordForm.resetFields();
    } catch (error: any) {
      message.error(error.response?.data?.message || '修改失败');
    } finally {
      setLoading(false);
    }
  };

  const handleUpgradeSkill = async (skillName: SkillType) => {
    try {
      setLoading(true);
      const data = await userAPI.upgradeSkill(skillName);
      setUser(data as User);
      setProfile(data as User);
      message.success(`${skillNames[skillName]} 升级成功！`);
    } catch (error: any) {
      message.error(error.response?.data?.message || '升级失败');
    } finally {
      setLoading(false);
    }
  };

  const radarData = profile?.knowledge
    ? {
        labels: Object.keys(profile.knowledge).map(k => elementNames[k] || k),
        datasets: [
          {
            label: '知识储备',
            data: Object.values(profile.knowledge),
            backgroundColor: 'rgba(114, 46, 209, 0.2)',
            borderColor: 'rgba(114, 46, 209, 1)',
            borderWidth: 2,
            pointBackgroundColor: Object.keys(profile.knowledge).map(k => elementColors[k] || '#667eea'),
          },
        ],
      }
    : null;

  const expForCurrentLevel = profile ? getExpForLevel(profile.level) : 0;
  const expForNextLevel = profile ? getExpForLevel(profile.level + 1) : 0;
  const expProgress = profile
    ? ((profile.experience - expForCurrentLevel) / (expForNextLevel - expForCurrentLevel)) * 100
    : 0;

  const winRate = profile && profile.stats.battlesWon + profile.stats.battlesLost > 0
    ? Math.round((profile.stats.battlesWon / (profile.stats.battlesWon + profile.stats.battlesLost)) * 100)
    : 0;

  const totalKnowledge = profile ? Object.values(profile.knowledge).reduce((sum, v) => sum + v, 0) : 0;

  return (
    <div>
      <Card
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span>👤 个人中心</span>
            <div>
              <Button
                icon={<EditOutlined />}
                onClick={() => {
                  form.setFieldsValue({
                    username: profile?.username,
                    email: profile?.email,
                    avatar: profile?.avatar,
                  });
                  setEditModalVisible(true);
                }}
                style={{ marginRight: 8 }}
              >
                编辑资料
              </Button>
              <Button icon={<SafetyOutlined />} onClick={() => setPasswordModalVisible(true)}>
                修改密码
              </Button>
            </div>
          </div>
        }
      >
        {profile && (
          <div>
            <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
              <Col xs={24} md={8}>
                <Card style={{ textAlign: 'center' }}>
                  <Avatar size={100} src={profile.avatar} icon={<UserOutlined />} style={{ marginBottom: 16 }} />
                  <h2 style={{ marginBottom: 8 }}>{profile.username}</h2>
                  <Tag color={profile.isOnline ? 'green' : 'default'} style={{ marginBottom: 16 }}>
                    {profile.isOnline ? '在线' : '离线'}
                  </Tag>
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ marginBottom: 8 }}>
                      <strong>等级 {profile.level}</strong>
                      <Progress
                        percent={Math.min(100, expProgress)}
                        showInfo={false}
                        size="small"
                        style={{ marginTop: 8 }}
                      />
                      <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
                        {profile.experience - expForCurrentLevel} / {expForNextLevel - expForCurrentLevel} 经验
                      </div>
                    </div>
                  </div>
                  <List
                    size="small"
                    dataSource={[
                      { label: '📧 邮箱', value: profile.email },
                      { label: '💰 金币', value: profile.gold.toLocaleString() },
                      { label: '⭐ 积分', value: profile.points.toLocaleString() },
                      { label: '🎭 声望', value: profile.reputation.toLocaleString() },
                      { label: '📚 藏书', value: profile.stats.totalBooks },
                      { label: '📅 注册时间', value: dayjs(profile.lastActive).format('YYYY-MM-DD') },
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

              <Col xs={24} md={16}>
                <Row gutter={[16, 16]}>
                  <Col xs={12}>
                    <Card>
                      <Statistic
                        title="⚔️ 战斗胜利"
                        value={profile.stats.battlesWon}
                        valueStyle={{ color: '#52c41a' }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12}>
                    <Card>
                      <Statistic
                        title="💔 战斗失败"
                        value={profile.stats.battlesLost}
                        valueStyle={{ color: '#ff4d4f' }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12}>
                    <Card>
                      <Statistic
                        title="🏆 胜率"
                        value={winRate}
                        suffix="%"
                        valueStyle={{ color: '#722ed1' }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12}>
                    <Card>
                      <Statistic
                        title="🔥 连胜"
                        value={profile.stats.currentStreak}
                        valueStyle={{ color: '#fa8c16' }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12}>
                    <Card>
                      <Statistic
                        title="📖 总知识量"
                        value={totalKnowledge}
                        prefix="🧠"
                        valueStyle={{ color: '#1890ff' }}
                      />
                    </Card>
                  </Col>
                  <Col xs={12}>
                    <Card>
                      <Statistic
                        title="📚 知识积累"
                        value={profile.stats.knowledgeAccumulated}
                        prefix="✨"
                        valueStyle={{ color: '#13c2c2' }}
                      />
                    </Card>
                  </Col>
                </Row>
              </Col>
            </Row>

            <Tabs defaultActiveKey="knowledge">
              <TabPane
                tab={
                  <span>
                    <BookOutlined /> 元素知识
                  </span>
                }
                key="knowledge"
              >
                <Row gutter={[16, 16]}>
                  <Col xs={24} lg={12}>
                    <Card title="🧠 元素知识雷达图">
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
                    <Card title="📊 知识详情">
                      {Object.entries(profile.knowledge || {}).map(([element, value]) => {
                        const maxValue = Math.max(...Object.values(profile.knowledge || {}));
                        const percent = maxValue > 0 ? (value / maxValue) * 100 : 0;
                        return (
                          <div key={element} style={{ marginBottom: 16 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                              <span>
                                {elementEmojis[element]} {elementNames[element]}
                              </span>
                              <strong style={{ color: elementColors[element] }}>
                                {value}
                              </strong>
                            </div>
                            <Progress
                              percent={percent}
                              showInfo={false}
                              strokeColor={elementColors[element]}
                              size="small"
                            />
                          </div>
                        );
                      })}
                    </Card>
                  </Col>
                </Row>
              </TabPane>

              <TabPane
                tab={
                  <span>
                    <ThunderboltOutlined /> 技能系统
                  </span>
                }
                key="skills"
              >
                <Row gutter={[16, 16]}>
                  {Object.entries(profile.skills || {}).map(([skillName, level]) => {
                    const cost = level * 100;
                    const canUpgrade = profile.gold >= cost && level < 10;
                    return (
                      <Col xs={24} md={8} key={skillName}>
                        <Card
                          title={skillNames[skillName]}
                          extra={
                            <Tag color="purple">Lv.{level}</Tag>
                          }
                          actions={[
                            <Tooltip title={canUpgrade ? `升级需要 ${cost} 金币` : level >= 10 ? '已达最高等级' : '金币不足'}>
                              <Button
                                type="primary"
                                disabled={!canUpgrade}
                                loading={loading}
                                onClick={() => handleUpgradeSkill(skillName as SkillType)}
                              >
                                升级 ({cost}💰)
                              </Button>
                            </Tooltip>,
                          ]}
                        >
                          <p style={{ color: '#666', marginBottom: 16 }}>
                            {skillDescriptions[skillName]}
                          </p>
                          <div>
                            <div style={{ marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}>
                              <span>等级进度</span>
                              <span>{level}/10</span>
                            </div>
                            <Progress
                              percent={(level / 10) * 100}
                              showInfo={false}
                              strokeColor={{ from: '#722ed1', to: '#eb2f96' }}
                            />
                          </div>
                        </Card>
                      </Col>
                    );
                  })}
                </Row>
              </TabPane>

              <TabPane
                tab={
                  <span>
                    <TrophyOutlined /> 我的藏书
                  </span>
                }
                key="books"
              >
                <Card title={`📚 藏书列表 (${userBooks.length}本)`}>
                  {userBooks.length > 0 ? (
                    <List
                      grid={{ gutter: 16, xs: 1, sm: 2, md: 3, lg: 4 }}
                      dataSource={userBooks.slice(0, 12)}
                      renderItem={(book) => (
                        <List.Item>
                          <Card
                            hoverable
                            style={{
                              borderLeft: `4px solid ${elementColors[book.element]}`,
                            }}
                          >
                            <div style={{ marginBottom: 8 }}>
                              <Tag color={elementColors[book.element]} style={{ marginRight: 4 }}>
                                {elementEmojis[book.element]} {elementNames[book.element]}
                              </Tag>
                              {book.isFragment && <Tag color="orange">残页</Tag>}
                            </div>
                            <h4 style={{ marginBottom: 4 }}>{book.title}</h4>
                            <p style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
                              {book.author}
                            </p>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <span style={{ fontSize: 12 }}>📖 {book.knowledgeValue} 知识</span>
                              <span style={{ fontSize: 12 }}>📄 {book.pages} 页</span>
                            </div>
                          </Card>
                        </List.Item>
                      )}
                    />
                  ) : (
                    <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
                      <BookOutlined style={{ fontSize: 48, marginBottom: 16 }} />
                      <p>暂无藏书，去收集一些魔法书吧！</p>
                    </div>
                  )}
                </Card>
              </TabPane>
            </Tabs>
          </div>
        )}
      </Card>

      <Modal
        title="编辑个人资料"
        open={editModalVisible}
        onCancel={() => setEditModalVisible(false)}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleUpdateProfile}>
          <Form.Item
            name="username"
            label="用户名"
            rules={[{ required: true, message: '请输入用户名' }]}
          >
            <Input prefix={<UserOutlined />} placeholder="请输入用户名" />
          </Form.Item>
          <Form.Item
            name="email"
            label="邮箱"
            rules={[
              { required: true, message: '请输入邮箱' },
              { type: 'email', message: '请输入有效的邮箱地址' },
            ]}
          >
            <Input placeholder="请输入邮箱" />
          </Form.Item>
          <Form.Item name="avatar" label="头像URL">
            <Input placeholder="请输入头像URL（可选）" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={loading} block>
              保存修改
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="修改密码"
        open={passwordModalVisible}
        onCancel={() => setPasswordModalVisible(false)}
        footer={null}
      >
        <Form form={passwordForm} layout="vertical" onFinish={handleChangePassword}>
          <Form.Item
            name="oldPassword"
            label="原密码"
            rules={[{ required: true, message: '请输入原密码' }]}
          >
            <Input.Password placeholder="请输入原密码" />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="新密码"
            rules={[
              { required: true, message: '请输入新密码' },
              { min: 6, message: '密码至少6位' },
            ]}
          >
            <Input.Password placeholder="请输入新密码" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="确认新密码"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: '请确认新密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('两次输入的密码不一致'));
                },
              }),
            ]}
          >
            <Input.Password placeholder="请再次输入新密码" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={loading} block>
              修改密码
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
