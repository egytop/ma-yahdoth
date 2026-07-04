const cheerio = require('cheerio');

module.exports = async (req, res) => {
    res.setHeader('Access-Control-Allow-Credentials', true);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }

    const { url } = req.query;
    if (!url) {
        return res.status(400).json({ error: 'يرجى إرسال رابط المقال المراد كشطه' });
    }

    try {
        const response = await fetch(url, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            }
        });

        if (!response.ok) throw new Error("فشل السيرفر في الوصول للموقع الأصلي");

        const html = await response.text();
        const $ = cheerio.load(html);

        let paragraphs = $('article p, main p, .story-body p, .article-p, .wysiwyg p, div[class*="article"] p');
        if (paragraphs.length === 0) paragraphs = $('p');

        let extractedHTML = "";
        let seenTexts = new Set();

        paragraphs.each((i, el) => {
            const text = $(el).text().trim();
            if (text.length > 65 && !seenTexts.has(text)) {
                if (!text.includes("اشترك") && !text.includes("تابعنا") && !text.includes("شارك القصة") && !text.includes("حقوق النشر")) {
                    seenTexts.add(text);
                    extractedHTML += `<p class="mb-5 text-zinc-800 dark:text-zinc-200 text-[17px] leading-relaxed font-normal">${text}</p>`;
                }
            }
        });

        return res.status(200).json({ fullText: extractedHTML });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};
