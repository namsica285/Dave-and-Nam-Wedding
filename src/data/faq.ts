// FAQ / Hỏi Đáp copy. English approved by Nam (2026-11-28, "FAQ page plan and draft answers" doc, version 2).
// Vietnamese is a first draft for Nam to review.
// Links inside answers: [words](slug) becomes a link to that page in the reader's language,
// e.g. [our Details page](details). Slugs: details, destination, destination/after-the-vows, gifts, rsvp.
// {phone} becomes the "Show phone number" button. {email} becomes Nam's email link.
// Questions marked quick:true appear in the "Quick Answers" list at the top instead of in their group.
type T = { en: string; vi: string };
export type QA = { q: T; a: T; quick?: boolean };
export type Group = { h: T; items: QA[] };

export const contact = { email: 'namsica285@gmail.com', phone: '515-771-4192' };

export const faq = {
  intro: {
    en: 'We’ve gathered the questions we hear most often. If yours isn’t here, please reach out. We’re always happy to help.',
    vi: 'Chúng tôi đã tổng hợp những câu hỏi thường gặp nhất. Nếu quý vị chưa tìm thấy câu trả lời, xin cứ liên hệ với chúng tôi. Chúng tôi luôn sẵn lòng giúp đỡ.',
  },
  quickH: { en: 'Quick Answers', vi: 'Giải Đáp Nhanh' },
  showPhone: { en: 'Show phone number', vi: 'Hiện số điện thoại' },
  closing: {
    en: 'Thank you for traveling near and far to celebrate with us. We can’t wait to see you in the desert.',
    vi: 'Cảm ơn quý vị đã không quản đường xa đến chung vui cùng chúng tôi. Chúng tôi rất mong được gặp quý vị giữa miền sa mạc.',
  },
  groups: [
    {
      h: { en: 'The Day', vi: 'Ngày Cưới' },
      items: [
        { quick: true,
          q: { en: 'When and where is the wedding?', vi: 'Đám cưới diễn ra khi nào và ở đâu?' },
          a: { en: 'We’ll celebrate on Friday, February 18, 2028, at The Buttes at Reflections, 9800 N Oracle Rd, Tucson, just outside Oro Valley. The ceremony and reception are both held there, so once you arrive, you’re with us for the whole evening.',
               vi: 'Lễ cưới sẽ diễn ra vào Thứ Sáu, ngày 18 tháng 2 năm 2028, tại The Buttes at Reflections, 9800 N Oracle Rd, Tucson, ngay cạnh Oro Valley. Lễ thành hôn và tiệc cưới đều tổ chức tại đây, nên khi đã đến nơi, quý vị có thể ở lại cùng chúng tôi suốt buổi tối.' } },
        { quick: true,
          q: { en: 'What time should I arrive?', vi: 'Tôi nên đến lúc mấy giờ?' },
          a: { en: 'We’re still finalizing the schedule. Exact times will be posted on [our Details page](details), and we’ll let you know as soon as they’re set.',
               vi: 'Chúng tôi vẫn đang hoàn thiện lịch trình. Giờ giấc cụ thể sẽ được cập nhật trên [trang Chi Tiết](details), và chúng tôi sẽ báo ngay cho quý vị khi đã có lịch chính thức.' } },
        { q: { en: 'Is the ceremony outdoors?', vi: 'Lễ thành hôn có tổ chức ngoài trời không?' },
          a: { en: 'Yes. We’ll say our vows in the garden, with the mountains as our backdrop. Dinner and dancing follow indoors, in a hall whose tall windows look out over the ridge.',
               vi: 'Có. Chúng tôi sẽ trao lời thề ước trong khu vườn, với dãy núi phía sau làm phông nền. Sau đó, tiệc tối và khiêu vũ diễn ra trong sảnh, nơi những ô cửa kính cao nhìn ra dãy núi.' } },
        { q: { en: 'What if it rains?', vi: 'Nếu trời mưa thì sao?' },
          a: { en: 'Rain is very rare in February. If the sky surprises us, the ceremony will simply move indoors to the hall, and the evening carries on as planned.',
               vi: 'Tháng Hai ở đây rất hiếm khi mưa. Nếu trời bất chợt đổ mưa, lễ thành hôn sẽ chuyển vào trong sảnh, và buổi tối vẫn diễn ra như dự định.' } },
        { q: { en: 'Will it be cold?', vi: 'Thời tiết có lạnh không?' },
          a: { en: 'February afternoons are mild, around 69°F (21°C), but evenings cool quickly to around 43°F (6°C) once the sun sets. We recommend bringing a warm layer. You’ll find more packing tips on [our Destination page](destination).',
               vi: 'Buổi chiều tháng Hai khá dễ chịu, khoảng 21°C (69°F), nhưng sau khi mặt trời lặn, trời se lạnh rất nhanh, xuống khoảng 6°C (43°F). Quý vị nên mang theo một áo ấm. Xem thêm gợi ý hành lý trên [trang Điểm Đến](destination).' } },
        { q: { en: 'What time does the celebration end?', vi: 'Tiệc cưới kết thúc lúc mấy giờ?' },
          a: { en: 'The celebration will wind down around 11 PM.', vi: 'Tiệc cưới sẽ khép lại vào khoảng 11 giờ đêm.' } },
      ],
    },
    {
      h: { en: 'RSVP', vi: 'Hồi Âm' },
      items: [
        { quick: true,
          q: { en: 'How do I RSVP?', vi: 'Tôi hồi âm bằng cách nào?' },
          a: { en: 'Right here on [our RSVP page](rsvp). Enter the 4-character code printed on your invitation, and your household’s names will appear. It only takes a minute.',
               vi: 'Ngay trên [trang Hồi Âm](rsvp) của trang web này. Quý vị nhập mã gồm 4 ký tự in trên thiệp mời, tên của gia đình quý vị sẽ hiện ra. Chỉ mất khoảng một phút.' } },
        { q: { en: 'When is the RSVP deadline?', vi: 'Hạn chót hồi âm là khi nào?' },
          a: { en: 'Please reply by November 25, 2027. This gives us time to share a final count with our venue and plan every detail with care.',
               vi: 'Xin quý vị hồi âm trước ngày 25 tháng 11 năm 2027, để chúng tôi kịp báo số khách cho nơi tổ chức và chuẩn bị chu đáo từng chi tiết.' } },
        { q: { en: 'I lost my code, or it isn’t working.', vi: 'Tôi bị mất mã, hoặc mã không dùng được.' },
          a: { en: 'Not to worry. Send us a note through [our Contact page](contact), and we’ll send your code again.',
               vi: 'Quý vị đừng lo. Xin gửi lời nhắn cho chúng tôi qua [trang Liên Hệ](contact), chúng tôi sẽ gửi lại mã cho quý vị.' } },
        { q: { en: 'Can I change my reply?', vi: 'Tôi có thể thay đổi hồi âm không?' },
          a: { en: 'Of course. Simply enter your code again and send a new reply by November 25, 2027. We’ll always go by your most recent response.',
               vi: 'Tất nhiên. Quý vị chỉ cần nhập lại mã và gửi hồi âm mới trước ngày 25 tháng 11 năm 2027. Chúng tôi sẽ luôn dùng hồi âm gần nhất của quý vị.' } },
        { quick: true,
          q: { en: 'Can I bring a guest?', vi: 'Tôi có thể dẫn thêm người đi cùng không?' },
          a: { en: 'Your invitation and RSVP page list everyone we’ve reserved a seat for. As space is limited, we’re only able to host the guests named on your invitation, and we’re grateful for your understanding. If you have a special circumstance, please reach out to us directly.',
               vi: 'Thiệp mời và trang Hồi Âm ghi rõ những khách mời mà chúng tôi đã dành chỗ. Vì số chỗ có hạn, chúng tôi chỉ có thể đón tiếp những khách có tên trên thiệp mời, và rất cảm ơn sự thông cảm của quý vị. Nếu có trường hợp đặc biệt, xin quý vị liên hệ trực tiếp với chúng tôi.' } },
        { quick: true,
          q: { en: 'Are children invited?', vi: 'Trẻ em có được mời không?' },
          a: { en: 'We’re still finalizing our plans for children and will share the details here soon. If you have questions in the meantime, please send us a note through [our Contact page](contact).',
               vi: 'Chúng tôi vẫn đang hoàn thiện kế hoạch dành cho các bé và sẽ sớm cập nhật tại đây. Nếu quý vị có thắc mắc trong lúc chờ đợi, xin gửi lời nhắn cho chúng tôi qua [trang Liên Hệ](contact).' } },
        { q: { en: 'How do I tell you about allergies or dietary needs?', vi: 'Tôi báo về dị ứng hoặc chế độ ăn uống bằng cách nào?' },
          a: { en: 'Please let us know in your RSVP. Vegetarian, vegan, gluten-free and halal meals can all be arranged, and we want everyone at our table to feel well cared for.',
               vi: 'Xin quý vị ghi chú khi hồi âm. Chúng tôi có thể chuẩn bị món chay, thuần chay, không gluten và halal, vì chúng tôi muốn mọi khách mời đều được chăm sóc chu đáo.' } },
      ],
    },
    {
      h: { en: 'What to Wear', vi: 'Trang Phục' },
      items: [
        { quick: true,
          q: { en: 'Is there a dress code?', vi: 'Có quy định về trang phục không?' },
          a: { en: 'There’s no dress code. Please wear whatever makes you feel your best. We simply can’t wait to celebrate with you.',
               vi: 'Không có quy định nào cả. Quý vị cứ mặc những gì khiến mình cảm thấy đẹp và thoải mái nhất. Chúng tôi chỉ mong được chung vui cùng quý vị.' } },
        { q: { en: 'Can I wear áo dài?', vi: 'Tôi có thể mặc áo dài không?' },
          a: { en: 'Absolutely, we’d love that. Áo dài and other traditional dress are warmly welcome.',
               vi: 'Rất hoan nghênh! Áo dài và các trang phục truyền thống khác đều được chào đón.' } },
        { q: { en: 'What shoes should I wear?', vi: 'Tôi nên mang giày gì?' },
          a: { en: 'The ceremony is in the garden, on flat paths with no stairs. Comfortable shoes, flats or block heels will serve you well.',
               vi: 'Lễ thành hôn diễn ra trong vườn, lối đi bằng phẳng và không có bậc thang. Giày thoải mái, giày bệt hoặc giày gót vuông sẽ phù hợp nhất.' } },
      ],
    },
    {
      h: { en: 'Getting Here & Staying', vi: 'Đường Đến & Nơi Ở' },
      items: [
        { q: { en: 'Which airport should I fly into?', vi: 'Tôi nên bay đến sân bay nào?' },
          a: { en: 'Tucson International (TUS) is closest, about 30 minutes from the venue, with nonstop flights from Minneapolis–St. Paul. Phoenix (PHX) offers more flights and is about a 2-hour drive.',
               vi: 'Sân bay quốc tế Tucson (TUS) gần nhất, cách nơi tổ chức khoảng 30 phút, có chuyến bay thẳng từ Minneapolis–St. Paul. Sân bay Phoenix (PHX) có nhiều chuyến bay hơn, cách khoảng 2 tiếng lái xe.' } },
        { q: { en: 'Do I need a car?', vi: 'Tôi có cần thuê xe không?' },
          a: { en: 'We recommend a rental car, or Uber and Lyft. Most nearby hotels don’t offer airport shuttles.',
               vi: 'Chúng tôi khuyên quý vị thuê xe, hoặc gọi xe Uber, Lyft. Phần lớn khách sạn gần đó không có xe đưa đón sân bay.' } },
        { q: { en: 'Is there parking?', vi: 'Có chỗ đậu xe không?' },
          a: { en: 'Yes, there’s plenty of free parking on site.', vi: 'Có, nơi tổ chức có bãi đậu xe rộng và miễn phí.' } },
        { quick: true,
          q: { en: 'Where should I stay?', vi: 'Tôi nên ở đâu?' },
          a: { en: 'We’re arranging our hotel recommendations now and will share them here soon. In the meantime, you’ll find nearby options on [our Destination page](destination).',
               vi: 'Chúng tôi đang chuẩn bị danh sách khách sạn gợi ý và sẽ sớm cập nhật tại đây. Trong lúc chờ đợi, quý vị có thể xem các lựa chọn gần nơi tổ chức trên [trang Điểm Đến](destination).' } },
        { q: { en: 'What time zone is Tucson in?', vi: 'Tucson thuộc múi giờ nào?' },
          a: { en: 'Arizona time (MST). Arizona doesn’t change its clocks, so in February it’s one hour behind Minneapolis.',
               vi: 'Giờ Arizona (MST). Arizona không đổi giờ theo mùa, nên vào tháng Hai, giờ ở đây chậm hơn Minneapolis một tiếng.' } },
      ],
    },
    {
      h: { en: 'At the Celebration', vi: 'Tại Tiệc Cưới' },
      items: [
        { q: { en: 'What’s for dinner?', vi: 'Thực đơn tiệc tối có gì?' },
          a: { en: 'We’re still planning the menu, and we’ll share it on [our Details page](details) once it’s set.',
               vi: 'Chúng tôi vẫn đang lên thực đơn, và sẽ chia sẻ trên [trang Chi Tiết](details) khi đã hoàn tất.' } },
        { q: { en: 'Will there be a bar?', vi: 'Có quầy đồ uống không?' },
          a: { en: 'Yes, drinks are on us all evening. Please raise a glass with us!', vi: 'Có, đồ uống được phục vụ suốt buổi tối, quý vị không phải trả gì. Mời quý vị cùng nâng ly với chúng tôi!' } },
        { q: { en: 'Can I take photos during the ceremony?', vi: 'Tôi có thể chụp ảnh trong lễ thành hôn không?' },
          a: { en: 'Yes, please do! We’ll be adding a page where you can share your photos and videos with us, and we’d love to see the day through your eyes.',
               vi: 'Xin cứ tự nhiên! Chúng tôi sẽ thêm một trang để quý vị chia sẻ ảnh và video với chúng tôi, vì chúng tôi rất muốn được nhìn lại ngày vui qua ánh mắt của quý vị.' } },
        { q: { en: 'Can I post photos on social media?', vi: 'Tôi có thể đăng ảnh lên mạng xã hội không?' },
          a: { en: 'Of course! We’d be delighted.', vi: 'Tất nhiên rồi! Chúng tôi rất vui.' } },
        { q: { en: 'Is the venue accessible?', vi: 'Nơi tổ chức có thuận tiện cho người đi lại khó khăn không?' },
          a: { en: 'Yes. Paths are flat with no stairs, restrooms are indoors, and the venue is ADA compliant. If there’s anything that would make you more comfortable, please let us know when you RSVP.',
               vi: 'Có. Lối đi bằng phẳng, không có bậc thang, nhà vệ sinh ở trong nhà, và nơi tổ chức đạt chuẩn ADA cho người khuyết tật. Nếu quý vị cần hỗ trợ gì thêm để thoải mái hơn, xin cho chúng tôi biết khi hồi âm.' } },
      ],
    },
    {
      h: { en: 'Gifts', vi: 'Mừng Cưới' },
      items: [
        { q: { en: 'Do you have a registry?', vi: 'Hai bạn có danh sách quà tặng không?' },
          a: { en: 'We don’t have a registry. Your presence truly is the greatest gift, and we don’t expect anything more. If you’d still like to give, there will be a gift box at the reception for cards, and Zelle and Venmo details are on [our Gifts page](gifts).',
               vi: 'Chúng tôi không có danh sách quà tặng. Sự hiện diện của quý vị thật sự là món quà quý giá nhất, và chúng tôi không mong đợi gì thêm. Nếu quý vị vẫn muốn gửi quà, sẽ có hộp mừng cưới tại tiệc, và thông tin Zelle, Venmo có trên [trang Mừng Cưới](gifts).' } },
        { q: { en: 'Should I bring a gift to the wedding?', vi: 'Tôi có nên mang quà đến đám cưới không?' },
          a: { en: 'Please don’t feel you need to. If you’d like to bring a card, there will be a gift box at the reception. And if you’re traveling, there’s no need to carry anything at all.',
               vi: 'Quý vị không cần bận tâm. Nếu muốn gửi thiệp, sẽ có hộp mừng cưới tại tiệc. Và nếu quý vị đi xa đến, xin đừng mang theo gì cả.' } },
      ],
    },
    {
      h: { en: 'The Weekend', vi: 'Cuối Tuần' },
      items: [
        { q: { en: 'Are there other events that weekend?', vi: 'Cuối tuần đó còn sự kiện nào khác không?' },
          a: { en: 'For now, the wedding day is our one planned gathering. If anything is added, we’ll share it here.',
               vi: 'Hiện tại, ngày cưới là dịp duy nhất chúng tôi tổ chức. Nếu có thêm sự kiện nào, chúng tôi sẽ cập nhật tại đây.' } },
        { q: { en: 'What should I do while I’m in Tucson?', vi: 'Tôi nên đi đâu khi ở Tucson?' },
          a: { en: '[Our Destination page](destination) gathers our favorite places around Tucson, and [After the Vows](destination/after-the-vows) has ideas if you’d like to stay for the weekend.',
               vi: '[Trang Điểm Đến](destination) tổng hợp những nơi chúng tôi yêu thích quanh Tucson, và trang [Sau Đám Cưới](destination/after-the-vows) có thêm gợi ý nếu quý vị muốn ở lại cuối tuần.' } },
      ],
    },
    {
      h: { en: 'Everything Else', vi: 'Những Điều Khác' },
      items: [
        { q: { en: 'Is the website in Vietnamese?', vi: 'Trang web có tiếng Anh không?' },
          a: { en: 'Yes. Tap “Tiếng Việt” at the top of any page to read the site in Vietnamese.', vi: 'Có. Bấm “English” ở đầu bất kỳ trang nào để đọc bằng tiếng Anh.' } },
        // "Will the ceremony be in English and Vietnamese?" stays hidden until Nam and Dave decide.
        { q: { en: 'Who do I contact with questions?', vi: 'Tôi liên hệ với ai khi có thắc mắc?' },
          a: { en: 'Reach out to us however you usually do, or send us a note through [our Contact page](contact).',
               vi: 'Quý vị cứ liên lạc với chúng tôi theo cách quen thuộc, hoặc gửi lời nhắn qua [trang Liên Hệ](contact).' } },
      ],
    },
  ] as Group[],
};
