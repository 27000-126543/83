import { useEffect, useState } from 'react';
import { Row, Col, Card, Button, Input, Select, Tag, Modal, Form, message, Tabs, List, Progress } from 'antd';
import { SearchOutlined, PlusOutlined, BookOutlined, ReadOutlined } from '@ant-design/icons';
import { useAppStore } from '../store';
import { bookAPI, libraryAPI } from '../api';
import type { MagicBook } from '../types';

const { Option } = Select;
const { TabPane } = Tabs;
const { TextArea } = Input;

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

const rarityNames: Record<string, string> = {
  common: '普通',
  uncommon: '优秀',
  rare: '稀有',
  epic: '史诗',
  legendary: '传说',
  mythic: '神话',
};

const rarityColors: Record<string, string> = {
  common: 'default',
  uncommon: 'green',
  rare: 'blue',
  epic: 'purple',
  legendary: 'orange',
  mythic: 'magenta',
};

const rarityMultipliers: Record<string, number> = {
  common: 1,
  uncommon: 1.5,
  rare: 2.5,
  epic: 4,
  legendary: 7,
  mythic: 12,
};

export default function BooksPage() {
  const { user } = useAppStore();
  const [books, setBooks] = useState<MagicBook[]>([]);
  const [filteredBooks, setFilteredBooks] = useState<MagicBook[]>([]);
  const [loading, setLoading] = useState(false);
  const [createModal, setCreateModal] = useState(false);
  const [detailModal, setDetailModal] = useState(false);
  const [selectedBook, setSelectedBook] = useState<MagicBook | null>(null);
  const [searchText, setSearchText] = useState('');
  const [filterElement, setFilterElement] = useState<string>('all');
  const [filterRarity, setFilterRarity] = useState<string>('all');
  const [form] = Form.useForm();
  const [readingProgress, setReadingProgress] = useState<Record<string, number>>({});

  useEffect(() => {
    loadBooks();
  }, []);

  useEffect(() => {
    filterBooks();
  }, [books, searchText, filterElement, filterRarity]);

  const loadBooks = async () => {
    try {
      setLoading(true);
      const data = await bookAPI.getUserBooks();
      setBooks(data as MagicBook[]);
    } catch (error) {
      console.error('Failed to load books:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterBooks = () => {
    let filtered = [...books];

    if (searchText) {
      const lowerSearch = searchText.toLowerCase();
      filtered = filtered.filter(
        (b) =>
          b.title.toLowerCase().includes(lowerSearch) ||
          b.author.toLowerCase().includes(lowerSearch) ||
          b.description.toLowerCase().includes(lowerSearch)
      );
    }

    if (filterElement !== 'all') {
      filtered = filtered.filter((b) => b.element === filterElement);
    }

    if (filterRarity !== 'all') {
      filtered = filtered.filter((b) => b.rarity === filterRarity);
    }

    setFilteredBooks(filtered);
  };

  const handleCreateBook = async (values: any) => {
    try {
      const knowledgeValue = values.knowledgeValue || Math.floor(
        values.pages * rarityMultipliers[values.rarity] * 0.5
      );

      await bookAPI.create({
        ...values,
        knowledgeValue,
        isFragment: false,
      });

      message.success('魔法书籍创建成功！');
      setCreateModal(false);
      form.resetFields();
      loadBooks();
    } catch (error: any) {
      message.error(error.response?.data?.message || '创建失败');
    }
  };

  const handleSynthesize = async (fragmentIds: string[]) => {
    try {
      await bookAPI.synthesizeFragment(fragmentIds);
      message.success('残页合成成功！获得完整魔法书！');
      loadBooks();
    } catch (error: any) {
      message.error(error.response?.data?.message || '合成失败');
    }
  };

  const handleRead = async (bookId: string) => {
    try {
      await bookAPI.markRead(bookId);
      setReadingProgress((prev) => ({ ...prev, [bookId]: 100 }));
      message.success('阅读完成！获得知识奖励！');
      loadBooks();
    } catch (error: any) {
      message.error(error.response?.data?.message || '阅读失败');
    }
  };

  const handleViewDetail = (book: MagicBook) => {
    setSelectedBook(book);
    setDetailModal(true);
  };

  const fragments = books.filter((b) => b.isFragment);
  const completeBooks = books.filter((b) => !b.isFragment);

  const fragmentGroups = fragments.reduce((acc: any, frag) => {
    const key = `${frag.element}-${frag.rarity}`;
    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(frag);
    return acc;
  }, {});

  return (
    <div>
      <Card
        loading={loading}
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span>📚 我的藏书阁 ({books.length} 本)</span>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateModal(true)}>
              创建魔法书
            </Button>
          </div>
        }
      >
        <div style={{ display: 'flex', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
          <Input
            prefix={<SearchOutlined />}
            placeholder="搜索书籍标题、作者..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ width: 300 }}
            allowClear
          />
          <Select
            value={filterElement}
            onChange={setFilterElement}
            style={{ width: 150 }}
          >
            <Option value="all">全部元素</Option>
            {Object.entries(elementNames).map(([key, name]) => (
              <Option key={key} value={key}>
                {elementEmojis[key]} {name}
              </Option>
            ))}
          </Select>
          <Select
            value={filterRarity}
            onChange={setFilterRarity}
            style={{ width: 150 }}
          >
            <Option value="all">全部稀有度</Option>
            {Object.entries(rarityNames).map(([key, name]) => (
              <Option key={key} value={key}>
                {name}
              </Option>
            ))}
          </Select>
        </div>

        <Tabs defaultActiveKey="all">
          <TabPane tab={`📖 完整书籍 (${completeBooks.length})`} key="all">
            <Row gutter={[16, 16]}>
              {filteredBooks
                .filter((b) => !b.isFragment)
                .map((book) => (
                  <Col xs={24} sm={12} lg={6} key={book._id}>
                    <Card
                      className="card-hover"
                      cover={
                        <div
                          className="book-cover"
                          onClick={() => handleViewDetail(book)}
                        >
                          <span>{elementEmojis[book.element]}</span>
                        </div>
                      }
                      actions={[
                        <Button
                          type="text"
                          icon={<ReadOutlined />}
                          onClick={() => handleRead(book._id)}
                        >
                          阅读
                        </Button>,
                      ]}
                    >
                      <Card.Meta
                        title={
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: 14 }}>{book.title}</span>
                            <Tag color={rarityColors[book.rarity]}>
                              {rarityNames[book.rarity]}
                            </Tag>
                          </div>
                        }
                        description={
                          <div>
                            <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>
                              {book.author}
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                              <span className={`element-${book.element}`}>
                                {elementEmojis[book.element]} {elementNames[book.element]}
                              </span>
                              <span>⭐ {book.knowledgeValue}</span>
                            </div>
                            {readingProgress[book._id] !== undefined && (
                              <Progress percent={readingProgress[book._id]} size="small" style={{ marginTop: 8 }} />
                            )}
                          </div>
                        }
                      />
                    </Card>
                  </Col>
                ))}
            </Row>
          </TabPane>

          <TabPane tab={`🧩 残页收藏 (${fragments.length})`} key="fragments">
            {Object.entries(fragmentGroups).length > 0 ? (
              <Row gutter={[16, 16]}>
                {Object.entries(fragmentGroups).map(([key, fragList]: [string, any]) => {
                  const [element, rarity] = key.split('-');
                  const required = 3;
                  const current = fragList.length;
                  const canSynthesize = current >= required;

                  return (
                    <Col xs={24} lg={12} key={key}>
                      <Card>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                          <div>
                            <Tag color={rarityColors[rarity]}>{rarityNames[rarity]}</Tag>
                            <span className={`element-${element}`} style={{ marginLeft: 8 }}>
                              {elementEmojis[element]} {elementNames[element]}
                            </span>
                          </div>
                          <Button
                            type="primary"
                            disabled={!canSynthesize}
                            onClick={() => handleSynthesize(fragList.map((f: any) => f._id))}
                          >
                            合成 ({current}/{required})
                          </Button>
                        </div>
                        <Progress
                          percent={Math.min((current / required) * 100, 100)}
                          format={() => `${current} / ${required} 残页`}
                        />
                        <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
                          {fragList.map((frag: any) => (
                            <div
                              key={frag._id}
                              style={{
                                width: 50,
                                height: 70,
                                background: `linear-gradient(135deg, ${elementColors[element] || '#667eea'}40, #764ba240)`,
                                borderRadius: 4,
                                border: '1px dashed #999',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 20,
                              }}
                              title={frag.title}
                            >
                              📜
                            </div>
                          ))}
                        </div>
                      </Card>
                    </Col>
                  );
                })}
              </Row>
            ) : (
              <div style={{ textAlign: 'center', padding: '40px 0', color: '#666' }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>📜</div>
                <p>暂无残页收藏</p>
                <p style={{ fontSize: 12 }}>完成每日事件有机会获得稀有书卷残页</p>
              </div>
            )}
          </TabPane>
        </Tabs>
      </Card>

      <Modal
        title="创建魔法书"
        open={createModal}
        onCancel={() => setCreateModal(false)}
        footer={null}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleCreateBook}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="title"
                label="书名"
                rules={[{ required: true, message: '请输入书名' }]}
              >
                <Input placeholder="魔法书的名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="author"
                label="作者"
                rules={[{ required: true, message: '请输入作者' }]}
              >
                <Input placeholder="书籍作者" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="element"
                label="元素系"
                rules={[{ required: true, message: '请选择元素' }]}
              >
                <Select placeholder="选择元素系">
                  {Object.entries(elementNames).map(([key, name]) => (
                    <Option key={key} value={key}>
                      {elementEmojis[key]} {name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="rarity"
                label="稀有度"
                rules={[{ required: true, message: '请选择稀有度' }]}
              >
                <Select placeholder="选择稀有度">
                  {Object.entries(rarityNames).map(([key, name]) => (
                    <Option key={key} value={key}>
                      {name} (x{rarityMultipliers[key]})
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="pages"
                label="页数"
                rules={[{ required: true, message: '请输入页数' }]}
              >
                <Input type="number" placeholder="书籍页数" min={10} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="knowledgeValue"
                label="知识价值 (可选)"
              >
                <Input type="number" placeholder="自动计算" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="description"
            label="书籍描述"
            rules={[{ required: true, message: '请输入描述' }]}
          >
            <TextArea rows={4} placeholder="描述这本书的内容..." />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              创建魔法书
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="书籍详情"
        open={detailModal}
        onCancel={() => setDetailModal(false)}
        footer={null}
        width={600}
      >
        {selectedBook && (
          <div>
            <div style={{ display: 'flex', gap: 24, marginBottom: 24 }}>
              <div
                className="book-cover"
                style={{ width: 150, height: 200, fontSize: 60 }}
              >
                {elementEmojis[selectedBook.element]}
              </div>
              <div style={{ flex: 1 }}>
                <h2 style={{ margin: 0, marginBottom: 8 }}>{selectedBook.title}</h2>
                <p style={{ color: '#666', marginBottom: 16 }}>{selectedBook.author}</p>
                <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                  <Tag color={rarityColors[selectedBook.rarity]}>
                    {rarityNames[selectedBook.rarity]}
                  </Tag>
                  <Tag className={`element-${selectedBook.element}`}>
                    {elementEmojis[selectedBook.element]} {elementNames[selectedBook.element]}
                  </Tag>
                </div>
                <Row gutter={16}>
                  <Col span={8}>
                    <Statistic title="知识价值" value={selectedBook.knowledgeValue} />
                  </Col>
                  <Col span={8}>
                    <Statistic title="页数" value={selectedBook.pages} />
                  </Col>
                  <Col span={8}>
                    <Statistic title="阅读时间" value={selectedBook.readingTime} suffix="秒" />
                  </Col>
                </Row>
              </div>
            </div>
            <Divider />
            <div>
              <h4 style={{ marginBottom: 8 }}>书籍简介</h4>
              <p style={{ color: '#666', lineHeight: 1.8 }}>{selectedBook.description}</p>
            </div>
            <div style={{ marginTop: 24 }}>
              <Button
                type="primary"
                icon={<ReadOutlined />}
                block
                size="large"
                onClick={() => handleRead(selectedBook._id)}
              >
                开始阅读
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
