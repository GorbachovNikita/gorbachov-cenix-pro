const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

(async function () {
   if (process?.argv?.[2]) {
      let arg_url = process?.argv?.[2];

      const idMatch = arg_url.match(/\/catalog\/(\d+)/);
      const catalog_id = idMatch ? Number(idMatch[1]) : NaN;

      const tailMatch = arg_url.match(/\/catalog\/\d+\/(.+?)(?:\/|\?|$)/);
      const category_name = tailMatch ? tailMatch[1] : '';

      const browser = await puppeteer.launch({
         headless: false,
      });
      const page = await browser.newPage();
      await page.goto(`https://www.vprok.ru`);

      await page.setViewport({
         width: 1100,
         height: 800,
      });

      page.on('response', async (resp) => {
         const url = resp.url();
         if (!url.includes('_next/data')) return;
         try {
            const body = await resp.json();
            if (resp.status() === 200) {
               let products = body?.['pageProps']?.['initialStore']?.['catalogPage']?.['products'];
               if (Array.isArray(products) && products?.length > 0) {
                  products = products?.map((item) => {
                     return {
                        name: item?.name,
                        url: `https://www.vprok.ru${item?.url}`,
                        rating: item?.rating,
                        reviews: item?.reviews,
                        price: item?.price,
                        promotionalPrice: item?.oldPrice !== 0 ? item?.price : undefined,
                        oldPrice: item?.oldPrice,
                        discountPercent: item?.discountPercent,
                     };
                  });

                  const outputBlocks = products.map((prod) => {
                     const lines = [
                        `Название товара: ${prod.name ?? ''}`,
                        `Ссылка на страницу товара: ${prod.url ?? ''}`,
                        `Рейтинг: ${prod.rating ?? ''}`,
                        `Количество отзывов: ${prod.reviews ?? ''}`,
                        `Цена: ${prod.price ?? ''}`,
                     ];

                     if (prod.promotionalPrice) {
                        lines.push(`Акционная цена: ${prod.promotionalPrice}`);
                        lines.push(`Цена до акции: ${prod.oldPrice ?? ''}`);
                        lines.push(`Размер скидки: ${prod.discountPercent ?? ''}%`);
                     }

                     return lines.join('\n');
                  });

                  const fileText = outputBlocks.join('\n\n');

                  fs.writeFile(path.resolve(process.cwd(), 'products-api.txt'), fileText, (err) => {
                     if (err) {
                        throw err;
                     }
                  });
               } else {
                  console.log('Товары на данной странице не найдены');
               }
            } else {
               console.log('Данные не удалось подгрузить');
            }
            await browser.close();
         } catch (e) {}
      });

      await page
         ?.waitForSelector('.Tooltip_closeIcon__skwl0')
         ?.then(() => console.log('"Tooltip_closeIcon__skwl0" найден'))
         ?.catch((e) => console.log('Ошибки: ' + e));

      await page.evaluate(() => {
         if (document.querySelector('.BurgerButton_burger__k87p1')) {
            document.querySelector('.BurgerButton_burger__k87p1').click();
         }
      });

      await page
         ?.waitForSelector('.BurgerButton_burger__k87p1')
         ?.then(() => console.log('"BurgerButton_burger__k87p1" найден'))
         ?.catch((e) => console.log('Ошибки: ' + e));

      const categoryElement = await page.evaluate(
         ({ id, slug }) => {
            const needle = `https://www.vprok.ru/catalog/${id}/${slug}`;
            const elements = document.querySelectorAll(`.Categories_itemLink__oqCcG`);
            const list = Array.from(elements, (element) => element?.href);
            let selectCategory = list.indexOf(needle);
            document.querySelectorAll(`.Categories_itemLink__oqCcG`)?.[selectCategory]?.click();
            return !!selectCategory;
         },
         { id: catalog_id, slug: category_name }
      );

      if (!categoryElement) {
         await browser.close();
         console.log('Выбранная категория не найдена');
      }
   } else {
      if (!process?.argv?.[2]) {
         console.log('Вы не указали ссылку на категорию товаров');
      }
   }
})();
