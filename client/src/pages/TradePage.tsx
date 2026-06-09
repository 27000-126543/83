import { useEffect, useState } from 'react';
import { Card, Button, Input, Select, Tag, Modal, Form, List, Row, Col, Statistic, message, Table } from 'antd';
import { SearchOutlined, PlusOutlined, ShoppingCartOutlined, DollarOutlined, HistoryOutlined } from '@ant-design/icons';
import { useAppStore } from '../store';
import { getSocket } from '../socket';
import { tradeAPI, bookAPI } from '../api';
import type { Trade, MagicBook } from '../types';

const { Option } = Select;

const elementEmojis: Record<string, string> = {
  fire: '🔥', ice: '❄️', lightning: '⚡', earth: '🌍',
  wind: '🌪️', light: '☀️', dark: '🌑', arcane: '✨',
};

const rarityNames: Record<string, string> = {
  common: '普通', uncommon: '优秀', rare: '稀有',
  epic: '史诗', legendary: '传说', mythic: '神话',
};

const rarityColors: Record<string, string> = {
  common: 'default', uncommon: 'green', rare: 'blue',
  epic: 'purple', legendary: 'orange', mythic: 'magenta',
};

export default function TradePage() {
  const { user } = useAppStore();
  const socket = getSocket();
  const [activeTrades, setActiveTrades] = useState<Trade[]>([]);
  const [myTrades, setMyTrades] = useState<Trade[]>([]);
  const [myBooks, setMyBooks] = useState<MagicBook[]>([]);
  const [priceSuggestion, setPriceSuggestion] = useState<any>(null);
  const [createModal, setCreateModal] = useState(false);
  const [filterElement, setFilterElement] = useState('all');
  const [filterRarity, setFilterRarity] = useState('all');
  const [form] = Form.useForm();
  const [priceHistory, setPriceHistory] = useState<any[]>([]);

  useEffect(() => {
    loadData();
    if (socket) {
      socket.on('global:trade', (data: any) => {
        if (data.type === 'completed') {
          message.info(`📢 ${data.bookTitle} 已成交！`);
          loadData();
        }
      });
    }
    return () => {
      socket?.off('global:trade');
    };
  }, [socket]);

  useEffect(() => {
    const element = form.getFieldValue('element');
    const rarity = form.getFieldValue('rarity');
    if (element && rarity) {
      loadPriceSuggestion(element, rarity);
    }
  }, [form.getFieldValue('element'), form.getFieldValue('rarity')]);

  const loadData = async () => {
    try {
      const [tradesData, myTradesData, booksData] = await Promise.all([
        tradeAPI.getActiveTrades(),
        tradeAPI.getMyTrades(),
        bookAPI.getUserBooks(),
      ]);
      setActiveTrades(tradesData as Trade[]);
      setMyTrades(myTradesData as Trade[]);
      setMyBooks((booksData as MagicBook[]).filter(b => !b.isFragment && !b.isBorrowed));
    } catch (error) {
      console.error('Failed to load trades:', error);
    }
  };

  const loadPriceSuggestion = async (element: string, rarity: string) => {
    try {
      const data = await tradeAPI.getPriceSuggestion(element, rarity);
      setPriceSuggestion(data);
      const history = await tradeAPI.getPriceHistory(element, rarity);
      setPriceHistory(history as any[]);
    } catch (error) {
      console.error('Failed to load price suggestion:', error);
    }
  };

  const handleCreateTrade = async (values: any) => {
    try {
      await tradeAPI.createListing(values);
      message.success('书籍已上架！');
      setCreateModal(false);
      form.resetFields();
      setPriceSuggestion(null);
      loadData();

      const book = myBooks.find(b => b._id === values.bookId);
      if (book && socket) {
        socket.emit('trade:announce', {
          tradeId: Date.now().toString(),
          bookTitle: book.title,
          price: values.price,
          sellerName: user?.username,
        });
      }
    } catch (error: any) {
      message.error(error.response?.data?.message || '上架失败');
    }
  };

  const handleBuy = async (tradeId: string, price: number) => {
    if (!user || user.gold < price) {
      message.error('金币不足！');
      return;
    }

    Modal.confirm({
      title: '确认购买',
      content: `确定要花费 ${price} 金币购买此书籍吗？`,
      onOk: async () => {
        try {
          await tradeAPI.buy(tradeId);
          message.success('购买成功！');
          loadData();
        } catch (error: any) {
          message.error(error.response?.data?.message || '购买失败');
        }
      },
    });
  };

  const handleCancel = async (tradeId: string) => {
    try {
      await tradeAPI.cancel(tradeId);
      message.success('已下架');
      loadData();
    } catch (error: any) {
      message.error(error.response?.data?.message || '下架失败');
    }
  };

  const filteredTrades = activeTrades.filter((t: any) => {
    if (filterElement !== 'all' && t.book?.element !== filterElement) return false;
    if (filterRarity !== 'all' && t.book?.rarity !== filterRarity) return false;
    return true;
  });

  const columns = [
    {
      title: '书籍',
      dataIndex: ['book', 'title'],
      key: 'title',
      render: (text: string, record: any) => (
        <div>
          <div>{elementEmojis[record.book?.element]} {text}</div>
          <div style={{ fontSize: 12, color: '#666' }}>{record.book?.author}</div>
        </div>
      ),
    },
    {
      title: '稀有度',
      dataIndex: ['book', 'rarity'],
      key: 'rarity',
      render: (rarity: string) => (
        <Tag color={rarityColors[rarity]}>{rarityNames[rarity]}</Tag>
      ),
    },
    {
      title: '卖家',
      dataIndex: ['seller', 'username'],
      key: 'seller',
    },
    {
      title: '价格',
      dataIndex: 'price',
      key: 'price',
      render: (price: number) => (
        <span style={{ color: '#faad14', fontWeight: 'bold' }}>💰 {price}</span>
      ),
      sorter: (a: any, b: any) => a.price - b.price,
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: any) => {
        const isMyTrade = record.sellerId === user?._id;
        return isMyTrade ? (
          <Button danger size="small" onClick={() => handleCancel(record._id)}>
            下架
          </Button>
        ) : (
          <Button
            type="primary"
            size="small"
            icon={<ShoppingCartOutlined />}
            onClick={() => handleBuy(record._id, record.price)}
            disabled={user?.gold < record.price}
          >
            购买
          </Button>
        );
      },
    },
  ];

  return (
    <div>
      <Card
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span>🛒 交易市场</span>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateModal(true)}>
              上架书籍
            </Button>
          </div>
        }
        extra={
          <span style={{ color: '#666' }}>
            我的金币: <span style={{ color: '#faad14', fontWeight: 'bold' }}>💰 {user?.gold || 0}</span>
          </span>
        }
      >
        <div style={{ display: 'flex', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
          <Select
            value={filterElement}
            onChange={setFilterElement}
            style={{ width: 150 }}
          >
            <Option value="all">全部元素</Option>
            {Object.entries(elementEmojis).map(([key, emoji]) => (
              <Option key={key} value={key}>{emoji} {key}</Option>
            ))}
          </Select>
          <Select
            value={filterRarity}
            onChange={setFilterRarity}
            style={{ width: 150 }}
          >
            <Option value="all">全部稀有度</Option>
            {Object.entries(rarityNames).map(([key, name]) => (
              <Option key={key} value={key}>{name}</Option>
            ))}
          </Select>
        </div>

        <Table
          columns={columns}
          dataSource={filteredTrades}
          rowKey="_id"
          pagination={{ pageSize: 10 }}
        />

        <Card title="📊 我的交易" style={{ marginTop: 24 }}>
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={24} sm={8}>
              <Statistic title="在售书籍" value={myTrades.filter((t: any) => t.status === 'active').length} />
            </Col>
            <Col xs={24} sm={8}>
              <Statistic
                title="已售出"
                value={myTrades.filter((t: any) => t.status === 'completed').length}
                valueStyle={{ color: '#52c41a' }}
              />
            </Col>
            <Col xs={24} sm={8}>
              <Statistic
                title="总收入"
                value={myTrades.filter((t: any) => t.status === 'completed').reduce((sum, t) => sum + t.price, 0)}
                prefix="💰"
                valueStyle={{ color: '#faad14' }}
              />
            </Col>
          </Row>

          <List
            dataSource={myTrades.slice(0, 10)}
            renderItem={(item: any) => (
              <List.Item
                actions={[
                  item.status === 'active' && (
                    <Button danger size="small" onClick={() => handleCancel(item._id)}>
                      下架
                    </Button>
                  ),
                ]}
              >
                <List.Item.Meta
                  title={
                    <span>
                      {elementEmojis[item.book?.element]} {item.book?.title}
                      <Tag color={rarityColors[item.book?.rarity]} style={{ marginLeft: 8 }}>
                        {rarityNames[item.book?.rarity]}
                      </Tag>
                    </span>
                  }
                  description={
                    <span>
                      <Tag color={item.status === 'active' ? 'blue' : item.status === 'completed' ? 'green' : 'default'}>
                        {item.status === 'active' ? '在售' : item.status === 'completed' ? '已售出' : '已取消'}
                      </Tag>
                      <span style={{ marginLeft: 8, color: '#faad14' }}>💰 {item.price}</span>
                    </span>
                  }
                />
              </List.Item>
            )}
          />
        </Card>
      </Card>

      <Modal
        title="上架书籍"
        open={createModal}
        onCancel={() => { setCreateModal(false); setPriceSuggestion(null); }}
        footer={null}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleCreateTrade}>
          <Form.Item
            name="bookId"
            label="选择书籍"
            rules={[{ required: true, message: '请选择书籍' }]}
          >
            <Select placeholder="选择要上架的书籍">
              {myBooks.map((book) => (
                <Option key={book._id} value={book._id}>
                  {elementEmojis[book.element]} {book.title} ({rarityNames[book.rarity]})
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="element"
            label="元素系 (用于价格建议)"
            rules={[{ required: true, message: '请选择元素' }]}
          >
            <Select placeholder="选择元素系">
              {Object.entries(elementEmojis).map(([key, emoji]) => (
                <Option key={key} value={key}>{emoji} {key}</Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="rarity"
            label="稀有度 (用于价格建议)"
            rules={[{ required: true, message: '请选择稀有度' }]}
          >
            <Select placeholder="选择稀有度">
              {Object.entries(rarityNames).map(([key, name]) => (
                <Option key={key} value={key}>{name}</Option>
              ))}
            </Select>
          </Form.Item>

          {priceSuggestion && (
            <Card size="small" style={{ marginBottom: 16, background: '#f9f0ff' }}>
              <div style={{ fontWeight: 'bold', marginBottom: 8 }}>💡 系统价格建议</div>
              <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
                近7天同类成交均价: <span style={{ color: '#722ed1', fontWeight: 'bold' }}>💰 {priceSuggestion.averagePrice}</span>
              </div>
              <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
                建议价格区间: <span style={{ color: '#52c41a', fontWeight: 'bold' }}>
                  💰 {priceSuggestion.minPrice} ~ {priceSuggestion.maxPrice}
                </span>
              </div>
              <div style={{ fontSize: 12, color: '#666' }}>
                成交数量: {priceSuggestion.tradeCount} 笔
              </div>
            </Card>
          )}

          <Form.Item
            name="price"
            label="定价 (金币)"
            rules={[{ required: true, message: '请输入价格' }]}
          >
            <Input type="number" placeholder="输入定价" min={1} />
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              确认上架
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
