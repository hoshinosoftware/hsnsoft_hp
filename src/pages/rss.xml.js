import rss from '@astrojs/rss';
import { SITE_DESCRIPTION, SITE_TITLE } from '../consts';
import { withBase } from '../utils/url';
import { getPosts, getTagNames, postPath, tagName } from '../utils/posts';

export async function GET(context) {
	const posts = await getPosts();
	const tagNames = await getTagNames();
	return rss({
		title: SITE_TITLE,
		description: SITE_DESCRIPTION,
		site: new URL(withBase('/'), context.site).href,
		items: posts.map((post) => ({
			title: post.data.title,
			description: post.data.description,
			pubDate: post.data.pubDate,
			categories: post.data.tags.map((tag) => tagName(tagNames, tag)),
			link: withBase(postPath(post.id)),
		})),
	});
}
