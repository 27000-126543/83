import { useEffect, useState } from 'react';
import { Card, Button, Input, Select, Tag, Modal, Form, List, Row, Col, Statistic, message, Progress, Tabs } from 'antd';
import { PlusOutlined, TeamOutlined, ArrowUpOutlined, BookOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useAppStore } from '../store';
import { guildAPI } from '../api';
import type { Guild } from '../types';

const { Option } = Select;
const { TabPane } = Tabs;

export default function GuildPage() {
  const { user } = useAppStore();
  const [guild, setGuild] = useState<Guild | null>(null);
  const [loading, setLoading] = useState(false);
  const [createModal, setCreateModal] = useState(false);
  const [contributeModal, setContributeModal] = useState(false);
  const [seminarModal, setSeminarModal] = useState(false);
  const [form] = Form.useForm();
  const [contributeForm] = Form.useForm();
  const [seminarForm] = Form.useForm();
  const [guildBooks, setGuildBooks] = useState<any[]>([]);
  const [isLeader, setIsLeader] = useState(false);

  useEffect(() => {
    loadGuild();
  }, []);

  const loadGuild = async () => {
    try {
      setLoading(true);
      const data = await guildAPI.getMyGuild().catch(() => null);
      setGuild(data as Guild);
      if (data) {
        setIsLeader((data as Guild).leaderId.toString() === user?._id);
        const books = await guildAPI.getGuildLibraryBooks();
        setGuildBooks(books as any[]);
      }
    } catch (error) {
      console.error('Failed to load guild:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGuild = async (values: any) => {
    try {
      await guildAPI.create(values);
      message.success('公会创建成功！');
      setCreateModal(false);
      form.resetFields();
      loadGuild();
    } catch (error: any) {
      message.error(error.response?.data?.message || '创建失败');
    }
  };

  const handleContribute = async (values: any) => {
    try {
      await guildAPI.contribute(values);
      message.success('贡献成功！');
      setContributeModal(false);
      contributeForm.resetFields();
      loadGuild();
    } catch (error: any) {
      message.error(error.response?.data?.message || '贡献失败');
    }
  };

  const handleStartSeminar = async (values: any) => {
    try {
      await guildAPI.startSeminar(values);
      message.success('研讨会已开始！');
      setSeminarModal(false);
      seminarForm.resetFields();
      loadGuild();
    } catch (error: any) {
      message.error(error.response?.data?.message || '创建失败');
    }
  };

  const handleUpgrade = async (type: 'jointLibrary' | 'seminarHall') => {
    try {
      await guildAPI.upgrade(type);
      message.success('升级成功！');
      loadGuild();
    } catch (error: any) {
      message.error(error.response?.data?.message || '升级失败');
    }
  };

  const handleJoinSeminar = async (sessionId: string) => {
    try {
      await guildAPI.joinSeminar(sessionId);
      message.success('已加入研讨会！');
      loadGuild();
    } catch (error: any) {
      message.error(error.response?.data?.message || '加入失败');
    }
  };

  const handleLeaveGuild = () => {
    Modal.confirm({
      title: '确认离开公会',
      content: '离开公会将清除所有贡献记录，确定要离开吗？',
      onOk: async () => {
        try {
          await guildAPI.leave();
          message.success('已离开公会');
          setGuild(null);
        } catch (error: any) {
          message.error(error.response?.data?.message || '操作失败');
        }
      },
    });
  };

  if (!guild && !loading) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 0' }}>
        <div style={{ fontSize: 80, marginBottom: 24 }}>🏰</div>
        <h2 style={{ marginBottom: 16 }}>您还没有加入公会</h2>
        <p style={{ color: '#666', marginBottom: 24 }}>
          创建或加入公会，共享联合图书馆和研讨厅，获得额外加成！
        </p>
        <div style={{ display: 'flex', gap: 16, justifyContent: 'center' }}>
          <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => setCreateModal(true)}>
            创建公会
          </Button>
          <Button size="large" icon={<TeamOutlined />}>
            搜索公会
          </Button>
        </div>

        <Modal
          title="创建公会"
          open={createModal}
          onCancel={() => setCreateModal(false)}
          footer={null}
          width={500}
        >
          <Form form={form} layout="vertical" onFinish={handleCreateGuild}>
            <Form.Item
              name="name"
              label="公会名称"
              rules={[{ required: true, message: '请输入公会名称' }]}
            >
              <Input placeholder="给公会起个名字" />
            </Form.Item>
            <Form.Item
              name="description"
              label="公会简介"
            >
              <Input.TextArea rows={4} placeholder="介绍一下您的公会..." />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" block>
                创建公会
              </Button>
            </Form.Item>
          </Form>
        </Modal>
      </div>
    );
  }

  return (
    <div>
      {guild && (
        <Card loading={loading}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <div>
              <h1 style={{ margin: 0, marginBottom: 8 }}>
                🏰 {guild.name}
              </h1>
              <Tag color="gold">Lv.{guild.level}</Tag>
              <Tag color="blue">{guild.members.length} 名成员</Tag>
              {isLeader && <Tag color="red">会长</Tag>}
            </div>
            {!isLeader && (
              <Button danger onClick={handleLeaveGuild}>
                离开公会
              </Button>
            )}
          </div>

          <Progress
            percent={Math.min((guild.experience / (1000 * Math.pow(1.5, guild.level - 1))) * 100, 100)}
            size="large"
            style={{ marginBottom: 24 }}
            format={() => `${guild.experience} / ${Math.floor(1000 * Math.pow(1.5, guild.level - 1))} 经验`}
          />

          <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
            <Col xs={24} sm={8}>
              <Card>
                <Statistic title="联合图书馆等级" value={guild.jointLibrary.level} suffix="级" />
                <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                  容量: {guild.jointLibrary.capacity} 本 · +{(guild.jointLibrary.bonus * 100).toFixed(0)}% 知识加成
                </div>
                {isLeader && (
                  <Button
                    type="primary"
                    size="small"
                    icon={<ArrowUpOutlined />}
                    style={{ marginTop: 8 }}
                    onClick={() => handleUpgrade('jointLibrary')}
                    block
                  >
                    升级
                  </Button>
                )}
              </Card>
            </Col>
            <Col xs={24} sm={8}>
              <Card>
                <Statistic title="研讨厅等级" value={guild.seminarHall.level} suffix="级" />
                <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                  +{(guild.seminarHall.bonus * 100).toFixed(0)}% 答题暴击概率
                </div>
                {isLeader && (
                  <Button
                    type="primary"
                    size="small"
                    icon={<ArrowUpOutlined />}
                    style={{ marginTop: 8 }}
                    onClick={() => handleUpgrade('seminarHall')}
                    block
                  >
                    升级
                  </Button>
                )}
              </Card>
            </Col>
            <Col xs={24} sm={8}>
              <Card>
                <Statistic title="总贡献" value={guild.members.reduce((sum, m) => sum + m.totalContribution, 0)} />
                <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                  我的贡献: {guild.members.find(m => m.userId.toString() === user?._id)?.totalContribution || 0}
                </div>
                <Button
                  type="primary"
                  size="small"
                  icon={<PlusOutlined />}
                  style={{ marginTop: 8 }}
                  onClick={() => setContributeModal(true)}
                  block
                >
                  贡献
                </Button>
              </Card>
            </Col>
          </Row>

          <Tabs defaultActiveKey="members">
            <TabPane tab={`👥 成员 (${guild.members.length})`} key="members">
              <List
                dataSource={guild.members}
                renderItem={(member) => (
                  <List.Item>
                    <List.Item.Meta
                      title={
                        <span>
                          {member.username}
                          <Tag color={member.role === 'leader' ? 'gold' : member.role === 'officer' ? 'blue' : 'default'} style={{ marginLeft: 8 }}>
                            {member.role === 'leader' ? '会长' : member.role === 'officer' ? '干部' : '成员'}
                          </Tag>
                        </span>
                      }
                      description={`贡献: ${member.totalContribution} · 加入于 ${new Date(member.joinedAt).toLocaleDateString()}`}
                    />
                  </List.Item>
                )}
              />
            </TabPane>

            <TabPane tab="📚 联合图书馆" key="library">
              <div style={{ marginBottom: 16 }}>
                <Button icon={<PlusOutlined />} onClick={() => message.info('请在藏书阁中选择书籍添加')}>
                  添加书籍
                </Button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 16 }}>
                {guildBooks.map((book: any) => (
                  <Card key={book._id} size="small" className="card-hover">
                    <div
                      className="book-cover"
                      style={{ width: '100%', aspectRatio: '3/4', marginBottom: 8, fontSize: 32 }}
                    >
                      {book.element?.[0] || '📖'}
                    </div>
                    <div style={{ fontSize: 12, textAlign: 'center' }}>{book.title}</div>
                  </Card>
                ))}
                {Array.from({ length: Math.max(0, guild.jointLibrary.capacity - guildBooks.length) }).map((_, i) => (
                  <Card key={`empty-${i}`} size="small" style={{ borderStyle: 'dashed', opacity: 0.5 }}>
                    <div
                      style={{
                        width: '100%',
                        aspectRatio: '3/4',
                        marginBottom: 8,
                        fontSize: 32,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: '#f0f2f5',
                        borderRadius: 8,
                        color: '#ccc',
                      }}
                    >
                      +
                    </div>
                    <div style={{ fontSize: 12, textAlign: 'center', color: '#999' }}>空位</div>
                  </Card>
                ))}
              </div>
            </TabPane>

            <TabPane tab="📝 研讨厅" key="seminar">
              <div style={{ marginBottom: 16 }}>
                <Button type="primary" icon={<PlusOutlined />} onClick={() => setSeminarModal(true)}>
                  发起研讨会
                </Button>
              </div>
              <List
                dataSource={guild.seminarHall.sessions}
                renderItem={(session: any) => (
                  <List.Item
                    actions={[
                      <Button
                        type="primary"
                        size="small"
                        onClick={() => handleJoinSeminar(session.id)}
                        disabled={session.participants.includes(user?._id || '')}
                      >
                        {session.participants.includes(user?._id || '') ? '已参加' : '参加'}
                      </Button>,
                    ]}
                  >
                    <List.Item.Meta
                      title={session.topic}
                      description={
                        <span>
                          主持人: {session.hostId} · {new Date(session.startTime).toLocaleString()} ·
                          {session.participants.length} 人参加
                        </span>
                      }
                    />
                  </List.Item>
                )}
              />
            </TabPane>

            <TabPane tab="📊 贡献记录" key="contributions">
              <List
                dataSource={guild.contributions.slice(-20).reverse()}
                renderItem={(item: any) => (
                  <List.Item>
                    <List.Item.Meta
                      title={
                        <span>
                          {item.type === 'gold' ? '💰 金币' : '📚 书籍'}贡献
                          <Tag color="blue" style={{ marginLeft: 8 }}>+{item.amount}</Tag>
                        </span>
                      }
                      description={new Date(item.timestamp).toLocaleString()}
                    />
                  </List.Item>
                )}
              />
            </TabPane>
          </Tabs>
        </Card>
      )}

      <Modal
        title="贡献"
        open={contributeModal}
        onCancel={() => setContributeModal(false)}
        footer={null}
      >
        <Form form={contributeForm} layout="vertical" onFinish={handleContribute}>
          <Form.Item
            name="type"
            label="贡献类型"
            rules={[{ required: true, message: '请选择类型' }]}
          >
            <Select placeholder="选择贡献类型">
              <Option value="gold">💰 金币</Option>
              <Option value="book">📚 书籍</Option>
            </Select>
          </Form.Item>
          <Form.Item
            name="amount"
            label="数量"
            rules={[{ required: true, message: '请输入数量' }]}
          >
            <Input type="number" placeholder="输入数量" min={1} />
          </Form.Item>
          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) => prev.type !== curr.type}
          >
            {({ getFieldValue }) =>
              getFieldValue('type') === 'book' ? (
                <Form.Item
                  name="bookId"
                  label="书籍 ID"
                  rules={[{ required: true, message: '请输入书籍 ID' }]}
                >
                  <Input placeholder="输入要贡献的书籍 ID" />
                </Form.Item>
              ) : null
            }
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              确认贡献
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="发起研讨会"
        open={seminarModal}
        onCancel={() => setSeminarModal(false)}
        footer={null}
      >
        <Form form={seminarForm} layout="vertical" onFinish={handleStartSeminar}>
          <Form.Item
            name="topic"
            label="研讨主题"
            rules={[{ required: true, message: '请输入主题' }]}
          >
            <Input placeholder="输入研讨主题" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              发起研讨会
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
