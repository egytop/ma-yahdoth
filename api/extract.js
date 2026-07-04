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
        const origin = new URL(url).origin;

        // 📷 1. اصطياد الصورة الرئيسية الأصلية فائقة الجودة من الميتا تاغز
        let highResCover = $('meta[property="og:image"]').attr('content') || 
                           $('meta[name="twitter:image"]').attr('content') || "";
        if (highResCover && highResCover.startsWith('/')) highResCover = origin + highResCover;

        // 📝 2. تحديد كتلة المقال الأساسية
        let contentBlock = $('article, main, .story-body, .article-container, .wysiwyg');
        if (contentBlock.length === 0) contentBlock = $('body');

        let extractedHTML = "";
        let seenTexts = new Set();

        // 🔄 3. المسح التتابعي الذكي للـ (الفقرات، العناوين الفرعية، والصور الداخلية)
        contentBlock.find('p, h2, h3, img').each((i, el) => {
            const tagName = el.tagName.toLowerCase();

            if (tagName === 'p') {
                const text = $(el).text().trim();
                if (text.length > 65 && !seenTexts.has(text)) {
                    if (!text.includes("اشترك") && !text.includes("تابعنا") && !text.includes("شارك القصة") && !text.includes("حقوق النشر")) {
                        seenTexts.add(text);
                        extractedHTML += `<p class="mb-5 text-zinc-700 dark:text-zinc-350 text-[17px] leading-relaxed text-justify font-normal">${text}</p>`;
                    }
                }
            } 
            else if (tagName === 'h2' || tagName === 'h3') {
                const headingText = $(el).text().trim();
                if (headingText.length > 15 && headingText.length < 120 && !headingText.includes("اقرأ أيضا")) {
                    extractedHTML += `<${tagName} class="text-xl font-bold text-zinc-900 dark:text-zinc-100 mt-8 mb-4 border-r-4 border-emerald-500 pr-3">${headingText}</${tagName}>`;
                }
            } 
            else if (tagName === 'img') {
                let imgSrc = $(el).attr('src') || $(el).attr('data-src') || $(el).attr('data-lazy-src');
                if (imgSrc && !imgSrc.includes('avatar') && !imgSrc.includes('logo') && !imgSrc.includes('icon') && !imgSrc.includes('pixel')) {
                    if (imgSrc.startsWith('/')) imgSrc = origin + imgSrc;
                    // تضمين الصورة الداخلية بهندسة بصرية مريحة للعين
                    extractedHTML += `
                        <div class="my-6 rounded-2xl overflow-hidden shadow-sm bg-zinc-100 dark:bg-zinc-800">
                            <img src="${imgSrc}" class="w-full h-auto max-h-[480px] object-cover" alt="صورة داخل المقال" onerror="this.parentNode.style.display='none'">
                        </div>`;
                }
            }
        });

        return res.status(200).json({ 
            fullText: extractedHTML,
            highResImage: highResCover
        });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};
