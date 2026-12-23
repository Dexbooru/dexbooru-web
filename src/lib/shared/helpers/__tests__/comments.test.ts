import type { TComment } from '#lib/shared/types/comments.ts';
import { describe, expect, test } from 'vitest';
import CommentTree from '../comments';

const makeComment = (overrides: Partial<TComment> & Pick<TComment, 'id'>): TComment => ({
	parentCommentId: null,
	content: 'mock data',
	postId: 'test-post-id',
	author: {
		id: 'test-user-id',
		profilePictureUrl: 'url',
		username: 'test-user',
	},
	createdAt: new Date(),
	updatedAt: new Date(),
	replyCount: 0,
	...overrides,
});

describe('CommentTree', () => {
	test('initializes constructor properly', () => {
		const tree = new CommentTree();

		expect(tree.getCount()).toBe(0);
		expect(tree.getLevelOrder().length).toBe(0);
	});

	test('adds root comment nodes to the tree properly', () => {
		const tree = new CommentTree();
		const rootComment = makeComment({
			id: 'root-comment-id',
		});
		tree.addComment(rootComment);
	});

	test('searches comments properly', () => {
		const tree = new CommentTree();
		const comment1 = makeComment({
			id: '1',
			content: 'Hello World',
			postId: 'p1',
			author: { id: 'u1', username: 'user1', profilePictureUrl: '' },
		});
		const comment2 = makeComment({
			id: '2',
			parentCommentId: '1',
			content: 'FOO BAR',
			postId: 'p1',
			author: { id: 'u2', username: 'user2', profilePictureUrl: '' },
		});

		tree.addComment(comment1);
		tree.addComment(comment2);

		expect(tree.search('hello').length).toBe(1);
		expect(tree.search('hello')[0]!.id).toBe('1');
		expect(tree.search('foo').length).toBe(1);
		expect(tree.search('foo')[0]!.id).toBe('2');
		expect(tree.search('BAR').length).toBe(1);
		expect(tree.search('BAR')[0]!.id).toBe('2');
		expect(tree.search('xyz').length).toBe(0);
	});

	test('compares comments correctly', () => {
		const t1 = new Date('2023-01-01');
		const t2 = new Date('2023-01-02');
		const c1 = makeComment({ id: '1', createdAt: t1 });
		const c2 = makeComment({ id: '2', createdAt: t2 });

		// Newer (t2) should come before Older (t1) -> return -1
		expect(CommentTree.compareComments(c2, c1)).toBe(-1);
		expect(CommentTree.compareComments(c1, c2)).toBe(1);
		expect(CommentTree.compareComments(c1, c1)).toBe(0);
	});

	test('edits comment', () => {
		const tree = new CommentTree();
		const c1 = makeComment({
			id: '1',
			content: 'Original',
			postId: 'p',
			author: { id: 'u', username: 'u', profilePictureUrl: '' },
		});
		tree.addComment(c1);

		const newTime = new Date();
		const result = tree.editComment('1', 'New', newTime);
		expect(result).toBe(true);

		const stored = tree.getReplies('root')[0]!;
		expect(stored.content).toBe('New');
		expect(stored.updatedAt).toBe(newTime);

		expect(tree.editComment('999', 'x', newTime)).toBe(false);
	});

	test('deletes comment recursively', () => {
		const tree = new CommentTree();
		const c1 = makeComment({
			id: '1',
			content: '1',
		});
		const c2 = makeComment({
			id: '2',
			parentCommentId: '1',
			content: '2',
		});

		tree.addComment(c1);
		tree.addComment(c2);
		expect(tree.getCount()).toBe(2);

		tree.deleteComment('1');
		expect(tree.getCount()).toBe(0);
		expect(tree.getReplies('root')).toEqual([]);
	});

	test('gets replies', () => {
		const tree = new CommentTree();
		const c1 = makeComment({
			id: '1',
			createdAt: new Date('2023-01-01'),
		});
		const c2 = makeComment({
			id: '2',
			createdAt: new Date('2023-01-02'),
		});

		tree.addComment(c1);
		tree.addComment(c2);

		const replies = tree.getReplies('root');
		expect(replies.map((c) => c.id)).toEqual(['2', '1']);
		expect(tree.getReplies('1')).toEqual([]);
		expect(tree.getReplies('non-existent')).toEqual([]);
	});

	test('gets level order', () => {
		const tree = new CommentTree();
		const c1 = makeComment({ id: '1' });
		const c2 = makeComment({ id: '2', parentCommentId: '1' });

		tree.addComment(c1);
		tree.addComment(c2);

		const order = tree.getLevelOrder();
		expect(order.map((c) => c.id)).toEqual(['1', '2']);
	});

	test('gets count', () => {
		const tree = new CommentTree();
		expect(tree.getCount()).toBe(0);
		tree.addComment(makeComment({ id: '1' }));
		expect(tree.getCount()).toBe(1);
	});
});
