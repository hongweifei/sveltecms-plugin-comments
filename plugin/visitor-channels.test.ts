import { describe, it, expect } from 'vitest';
import { visitorChannelStateOf, type VisitorProviderEntry } from './visitor-channels';

const PROVIDERS: VisitorProviderEntry[] = [
	{ id: 'wechat', label: '微信' },
	{ id: 'qq', label: 'QQ' }
];

/**
 * 访客渠道视图（框架 better-auth 单身份 + `account` 表）：
 * 身份只有一套，第三方渠道挂在同一个 `user.id` 下。
 *
 * - 未登录：没有账号可挂，不给绑定入口；
 * - 已登录且已挂渠道：未挂的提供方作为绑定入口；
 * - 渠道多于一个时框架才允许解绑。
 */
describe('访客渠道视图', () => {
	it('未登录：没有账号就没有绑定入口', () => {
		const state = visitorChannelStateOf(null, PROVIDERS);
		expect(state.current).toBeNull();
		expect(state.bound).toEqual([]);
		expect(state.available).toEqual([]);
		expect(state.canUnbind).toBe(false);
	});

	it('单渠道账号：当前渠道在绑，另一提供方给绑定入口', () => {
		const state = visitorChannelStateOf(
			{
				authenticated: true,
				bindings: [{ provider: 'wechat', nickname: '小明', avatar: null, lastLoginAt: null }],
				canUnbind: false
			},
			PROVIDERS
		);
		expect(state.current).toBe('wechat');
		expect(state.bound.map((b) => b.provider)).toEqual(['wechat']);
		expect(state.available.map((p) => p.id)).toEqual(['qq']);
		expect(state.canUnbind).toBe(false);
	});

	it('双渠道账号：没有可绑定项，允许解绑', () => {
		const state = visitorChannelStateOf(
			{
				authenticated: true,
				bindings: [
					{ provider: 'qq', nickname: 'QQ 用户', avatar: null, lastLoginAt: null },
					{ provider: 'wechat', nickname: '微信用户', avatar: null, lastLoginAt: null }
				],
				canUnbind: true
			},
			PROVIDERS
		);
		expect(state.bound.map((b) => b.provider)).toEqual(['qq', 'wechat']);
		expect(state.available).toEqual([]);
		expect(state.canUnbind).toBe(true);
	});

	it('单个渠道时即使端点亮了 canUnbind 也不允许解绑', () => {
		const state = visitorChannelStateOf(
			{
				authenticated: true,
				bindings: [{ provider: 'wechat', nickname: null, avatar: null, lastLoginAt: null }],
				canUnbind: true
			},
			PROVIDERS
		);
		expect(state.canUnbind).toBe(false);
	});

	it('没有已挂渠道时不引导绑定（避免把未登录访客引去绑定页）', () => {
		const state = visitorChannelStateOf(
			{ authenticated: true, bindings: [], canUnbind: false },
			PROVIDERS
		);
		expect(state.bound).toEqual([]);
		expect(state.available).toEqual([]);
		expect(state.current).toBeNull();
	});

	it('脏数据容错：缺 provider 的绑定丢弃，同渠道重复只留一条', () => {
		const state = visitorChannelStateOf(
			{
				authenticated: true,
				bindings: [
					{ provider: '', nickname: '空渠道' },
					{ provider: 'wechat', nickname: '旧昵称' },
					{ provider: 'wechat', nickname: '新昵称' },
					{ nickname: '没有 provider' }
				] as never,
				canUnbind: true
			},
			PROVIDERS
		);
		expect(state.bound).toHaveLength(1);
		expect(state.bound[0].nickname).toBe('旧昵称');
		expect(state.canUnbind).toBe(false);
	});

	it('提供方清单为空时不给绑定入口', () => {
		const state = visitorChannelStateOf(
			{
				authenticated: true,
				bindings: [{ provider: 'wechat', nickname: null, avatar: null, lastLoginAt: null }]
			},
			[]
		);
		expect(state.available).toEqual([]);
		expect(state.current).toBe('wechat');
	});
});
