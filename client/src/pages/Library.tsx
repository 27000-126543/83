import { useEffect, useState } from 'react';
import { Card, Button, Form, Input, Select, Modal, List, Avatar, Tag, Row, Col, Statistic, message, Tabs, Divider } from 'antd';
import { PlusOutlined, UserOutlined, CheckOutlined, CloseOutlined, SettingOutlined, ArrowUpOutlined } from '@ant-design/icons';
import { useParams } from 'react-router-dom';
import { useAppStore } from '../store';
import { libraryAPI } from '../api';
import type { Library, LibraryMember, Shelf } from '../types';

const { Option } = Select;
const { TextArea } = Input;
const { TabPane } = Tabs;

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

const rarityColors: Record<string, string> = {
  common: 'default',
  uncommon: 'green',
  rare: 'blue',
  epic: 'purple',
  legendary: 'orange',
  mythic: 'magenta',
};

export default function LibraryPage() {
  const { id } = useParams();
  const { user } = useAppStore();
  const [library, setLibrary] = useState<Library | null>(null);
  const [books, setBooks] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [createModal, setCreateModal] = useState(false);
  const [shelfModal, setShelfModal] = useState(false);
  const [memberModal, setMemberModal] = useState(false);
  const [form] = Form.useForm();
  const [shelfForm] = Form.useForm();
  const [memberForm] = Form.useForm();

  useEffect(() => {
    loadLibrary();
  }, [id]);

  const loadLibrary = async () => {
    try {
      setLoading(true);
      let data;
      if (id) {
        data = await libraryAPI.getLibrary(id);
      } else {
        data = await libraryAPI.getMyLibrary().catch(() => null);
      }
      setLibrary(data as Library);
      if (data) {
        const booksData = await libraryAPI.getLibraryBooks((data as Library)._id);
        setBooks(booksData as any[]);
      }
    } catch (error) {
      console.error('Failed to load library:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateLibrary = async (values: any) => {
    try {
      await libraryAPI.create(values);
      message.success('图书馆创建成功！');
      setCreateModal(false);
      form.resetFields();
      loadLibrary();
    } catch (error: any) {
      message.error(error.response?.data?.message || '创建失败');
    }
  };

  const handleAddShelf = async (values: any) => {
    if (!library) return;
    try {
      await libraryAPI.addShelf(library._id, values);
      message.success('书架添加成功！');
      setShelfModal(false);
      shelfForm.resetFields();
      loadLibrary();
    } catch (error: any) {
      message.error(error.response?.data?.message || '添加失败');
    }
  };

  const handleAddMember = async (values: any) => {
    if (!library) return;
    try {
      await libraryAPI.addMember(library._id, values.userId, values.role);
      message.success('成员添加成功！');
      setMemberModal(false);
      memberForm.resetFields();
      loadLibrary();
    } catch (error: any) {
      message.error(error.response?.data?.message || '添加失败');
    }
  };

  const handleApproveBook = async (bookId: string, approve: boolean) => {
    if (!library) return;
    try {
      await libraryAPI.approveBook(library._id, bookId, approve);
      message.success(approve ? '已批准上架' : '已拒绝');
      loadLibrary();
    } catch (error: any) {
      message.error(error.response?.data?.message || '操作失败');
    }
  };

  const handleApproveBorrow = async (borrowId: string, approve: boolean) => {
    if (!library) return;
    try {
      await libraryAPI.approveBorrow(library._id, borrowId, approve);
      message.success(approve ? '已批准借阅' : '已拒绝');
      loadLibrary();
    } catch (error: any) {
      message.error(error.response?.data?.message || '操作失败');
    }
  };

  const handleOptimizeShelves = async () => {
    if (!library) return;
    try {
      await libraryAPI.optimizeShelves(library._id);
      message.success('书架优化完成！知识积累速度和阅读效率已提升');
      loadLibrary();
    } catch (error: any) {
      message.error(error.response?.data?.message || '优化失败');
    }
  };

  const isCuratorOrAdmin = library &&
    user &&
    (library.ownerId === user._id ||
      library.members.find(m => m.userId === user._id && ['curator', 'admin'].includes(m.role)));

  if (!library && !loading) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 0' }}>
        <div style={{ fontSize: 80, marginBottom: 24 }}>🏛️</div>
        <h2 style={{ marginBottom: 16 }}>您还没有创建图书馆</h2>
        <p style={{ color: '#666', marginBottom: 24 }}>创建您的专属魔法图书馆，开始收集魔法书籍！</p>
        <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => setCreateModal(true)}>
          创建图书馆
        </Button>

        <Modal
          title="创建图书馆"
          open={createModal}
          onCancel={() => setCreateModal(false)}
          footer={null}
          width={500}
        >
          <Form form={form} layout="vertical" onFinish={handleCreateLibrary}>
            <Form.Item
              name="name"
              label="图书馆名称"
              rules={[{ required: true, message: '请输入名称' }]}
            >
              <Input placeholder="给您的图书馆起个名字" />
            </Form.Item>
            <Form.Item
              name="style"
              label="图书馆风格"
              rules={[{ required: true, message: '请选择风格' }]}
            >
              <Select placeholder="选择风格">
                <Option value="classic">🏛️ 古典风格</Option>
                <Option value="mystic">🌙 神秘风格</Option>
              </Select>
            </Form.Item>
            <Form.Item
              name="description"
              label="图书馆简介"
            >
              <TextArea rows={4} placeholder="介绍一下您的图书馆..." />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" block>
                创建图书馆
              </Button>
            </Form.Item>
          </Form>
        </Modal>
      </div>
    );
  }

  return (
    <div>
      <Card loading={loading}>
        {library && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <div>
                <h1 style={{ margin: 0, marginBottom: 8 }}>
                  {library.style === 'classic' ? '🏛️' : '🌙'} {library.name}
                </h1>
                <Tag color={library.style === 'classic' ? 'blue' : 'purple'}>
                  {library.style === 'classic' ? '古典风格' : '神秘风格'}
                </Tag>
                <Tag color="gold">⭐ {library.rating.toFixed(1)} 评分</Tag>
              </div>
              {isCuratorOrAdmin && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <Button icon={<SettingOutlined />}>管理设置</Button>
                  <Button icon={<ArrowUpOutlined />} onClick={handleOptimizeShelves}>
                    优化书架
                  </Button>
                </div>
              )}
            </div>

            <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
              <Col xs={24} sm={12} lg={6}>
                <Card>
                  <Statistic title="藏书量" value={library.totalBooks} />
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card>
                  <Statistic title="知识总量" value={library.totalKnowledge.toLocaleString()} />
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card>
                  <Statistic
                    title="知识积累速度"
                    value={library.knowledgePerSecond.toFixed(2)}
                    suffix="知识/秒"
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card>
                  <Statistic
                    title="阅读效率"
                    value={library.readingEfficiency.toFixed(1)}
                    suffix="%"
                  />
                </Card>
              </Col>
            </Row>

            <Tabs defaultActiveKey="shelves">
              <TabPane tab="📚 书架" key="shelves">
                {isCuratorOrAdmin && (
                  <div style={{ marginBottom: 16 }}>
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setShelfModal(true)}>
                      添加书架
                    </Button>
                  </div>
                )}

                {library.shelves.map((shelf: Shelf) => (
                  <div key={shelf.id} className="shelf-container">
                    <div className="shelf-title">
                      <span>
                        {shelf.element && elementEmojis[shelf.element]} {shelf.name}
                      </span>
                      <span>
                        {shelf.books.length} / {shelf.capacity} 本 · +{(shelf.bonus * 100).toFixed(0)}% 加成
                      </span>
                    </div>
                    <div className="books-on-shelf">
                      {books
                        .filter((b: any) => b.shelfId === shelf.id)
                        .map((book: any) => (
                          <div
                            key={book._id}
                            style={{
                              width: 60,
                              height: 90,
                              borderRadius: 4,
                              background: `linear-gradient(135deg, #667eea, #764ba2)`,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 24,
                              color: 'white',
                              cursor: 'pointer',
                              position: 'relative',
                            }}
                            title={book.title}
                          >
                            {elementEmojis[book.element]}
                            <Tag
                              color={rarityColors[book.rarity]}
                              style={{
                                position: 'absolute',
                                top: -5,
                                right: -5,
                                fontSize: 10,
                                padding: '0 4px',
                              }}
                            >
                              {book.rarity[0].toUpperCase()}
                            </Tag>
                          </div>
                        ))}
                      {Array.from({ length: shelf.capacity - shelf.books.length }).map((_, i) => (
                        <div
                          key={`empty-${i}`}
                          style={{
                            width: 60,
                            height: 90,
                            borderRadius: 4,
                            background: 'rgba(255,255,255,0.1)',
                            border: '2px dashed rgba(255,255,255,0.3)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 20,
                            color: 'rgba(255,255,255,0.5)',
                          }}
                        >
                          +
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </TabPane>

              <TabPane tab="👥 成员" key="members">
                {isCuratorOrAdmin && (
                  <div style={{ marginBottom: 16 }}>
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setMemberModal(true)}>
                      添加成员
                    </Button>
                  </div>
                )}

                <List
                  dataSource={library.members}
                  renderItem={(member: LibraryMember) => (
                    <List.Item>
                      <List.Item.Meta
                        avatar={<Avatar icon={<UserOutlined />} />}
                        title={member.username}
                        description={`加入于 ${new Date(member.joinedAt).toLocaleDateString()}`}
                      />
                      <Tag color={member.role === 'curator' ? 'gold' : member.role === 'admin' ? 'blue' : 'default'}>
                        {member.role === 'curator' ? '馆长' : member.role === 'admin' ? '管理员' : '成员'}
                      </Tag>
                    </List.Item>
                  )}
                />
              </TabPane>

              {isCuratorOrAdmin && (
                <>
                  <TabPane tab={`📋 待审书籍 (${library.pendingBooks.length})`} key="pending-books">
                    <List
                      dataSource={library.pendingBooks}
                      renderItem={(item: any) => (
                        <List.Item
                          actions={[
                            <Button
                              type="text"
                              icon={<CheckOutlined />}
                              onClick={() => handleApproveBook(item.bookId, true)}
                            >
                              批准
                            </Button>,
                            <Button
                              type="text"
                              danger
                              icon={<CloseOutlined />}
                              onClick={() => handleApproveBook(item.bookId, false)}
                            >
                              拒绝
                            </Button>,
                          ]}
                        >
                          <List.Item.Meta
                            title={`书籍 ID: ${item.bookId}`}
                            description={`提交者: ${item.submittedBy} · ${new Date(item.submittedAt).toLocaleString()}`}
                          />
                        </List.Item>
                      )}
                    />
                  </TabPane>

                  <TabPane tab={`🔄 借阅申请 (${library.pendingBorrows.length})`} key="pending-borrows">
                    <List
                      dataSource={library.pendingBorrows}
                      renderItem={(item: any) => (
                        <List.Item
                          actions={[
                            <Button
                              type="text"
                              icon={<CheckOutlined />}
                              onClick={() => handleApproveBorrow(item.bookId, true)}
                            >
                              批准
                            </Button>,
                            <Button
                              type="text"
                              danger
                              icon={<CloseOutlined />}
                              onClick={() => handleApproveBorrow(item.bookId, false)}
                            >
                              拒绝
                            </Button>,
                          ]}
                        >
                          <List.Item.Meta
                            title={`书籍 ID: ${item.bookId}`}
                            description={`申请者: ${item.requestedBy} · ${new Date(item.requestedAt).toLocaleString()}`}
                          />
                        </List.Item>
                      )}
                    />
                  </TabPane>
                </>
              )}
            </Tabs>
          </div>
        )}
      </Card>

      <Modal
        title="添加书架"
        open={shelfModal}
        onCancel={() => setShelfModal(false)}
        footer={null}
      >
        <Form form={shelfForm} layout="vertical" onFinish={handleAddShelf}>
          <Form.Item
            name="name"
            label="书架名称"
            rules={[{ required: true, message: '请输入名称' }]}
          >
            <Input placeholder="给书架起个名字" />
          </Form.Item>
          <Form.Item
            name="element"
            label="专注元素 (可选，获得额外加成)"
          >
            <Select placeholder="选择专注元素">
              <Option value="fire">🔥 火焰</Option>
              <Option value="ice">❄️ 冰霜</Option>
              <Option value="lightning">⚡ 雷电</Option>
              <Option value="earth">🌍 大地</Option>
              <Option value="wind">🌪️ 风暴</Option>
              <Option value="light">☀️ 光明</Option>
              <Option value="dark">🌑 暗影</Option>
              <Option value="arcane">✨ 奥术</Option>
            </Select>
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              添加书架
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="添加成员"
        open={memberModal}
        onCancel={() => setMemberModal(false)}
        footer={null}
      >
        <Form form={memberForm} layout="vertical" onFinish={handleAddMember}>
          <Form.Item
            name="userId"
            label="用户 ID"
            rules={[{ required: true, message: '请输入用户 ID' }]}
          >
            <Input placeholder="输入要添加的用户 ID" />
          </Form.Item>
          <Form.Item
            name="role"
            label="角色"
            rules={[{ required: true, message: '请选择角色' }]}
          >
            <Select placeholder="选择角色">
              <Option value="admin">管理员</Option>
              <Option value="member">普通成员</Option>
            </Select>
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              添加成员
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
