
/* =========================================================
   QUYNH HANZII WORLD
   PUBLIC WEBSITE CONTENT
   Load published content from Supabase
========================================================= */

(() => {
  "use strict";

  const SUPABASE_URL =
    "https://auhbjqdvfmyjllqqnmbf.supabase.co";

  const SUPABASE_ANON_KEY =
    "sb_publishable_BLvWmoKq2C5F2tjNPUnGHw_GRWbCq7_";

  const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  );

  const DEFAULTS = {
    homepage_hero: {
      title: "Khám phá thế giới tiếng Trung theo cách của bạn.",
      subtitle:
        "Một không gian học tập trực tuyến được thiết kế để bạn chinh phục tiếng Trung từng bước."
    },
    teacher_profile: {
      title: "Đỗ Thị Thúy Quỳnh",
      subtitle: "翠琼老师"
    },
    homepage_about: {
      title: "Học tiếng Trung bằng sự tận tâm và cảm hứng.",
      content:
        "QUYNH HANZII WORLD hướng đến một môi trường học tập tích cực, có định hướng và phù hợp với năng lực của từng học viên."
    }
  };

  let contentData = {};

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function safeImageUrl(value) {
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol)
        ? url.href
        : "";
    } catch {
      return "";
    }
  }

  function getSection(key) {
    return contentData[key] || DEFAULTS[key] || {};
  }

  async function loadContent() {
    const { data, error } = await db
      .from("website_content")
      .select("*")
      .eq("is_published", true);

    if (error) {
      console.error(
        "Không thể tải nội dung website:",
        error.message
      );
      return;
    }

    contentData = {};

    (data || []).forEach(item => {
      contentData[item.section_key] = item;
    });

    renderHero();
    renderTeacher();
    renderAbout();
    renderCourses();
    renderAchievements();
    renderContact();
  }

  function renderHero() {
    const section = getSection("homepage_hero");

    const heading = document.querySelector(".hero-content h1");
    const description = document.querySelector(".hero-description");
    const image = safeImageUrl(section.image_url);

    if (section.title && heading) {
      heading.textContent = section.title;
    }

    if (section.content && description) {
      description.textContent = section.content;
    } else if (section.subtitle && description) {
      description.textContent = section.subtitle;
    }

    if (image) {
      const art = document.querySelector(".hero-art");
      if (art) {
        art.style.backgroundImage = `url("${image}")`;
        art.style.backgroundSize = "cover";
        art.style.backgroundPosition = "center";
      }
    }
  }

  function renderTeacher() {
    const section = getSection("teacher_profile");
    const extra = section.extra_data || {};

    const name = section.title || "Đỗ Thị Thúy Quỳnh";
    const chineseName = section.subtitle || "翠琼老师";

    const heading = document.querySelector(".teacher-content h2");
    const paragraph = document.querySelector(".teacher-content p");
    const decoration = document.querySelector(
      ".teacher-decoration-inner"
    );

    if (heading) {
      heading.textContent = `${name} · ${chineseName}`;
    }

    const details = [];

    if (extra.specialization) {
      details.push(`Chuyên môn: ${extra.specialization}`);
    }

    if (extra.degree) {
      details.push(`Học vị: ${extra.degree}`);
    }

    if (Array.isArray(extra.education) && extra.education.length) {
      details.push(`Học vấn: ${extra.education.join(" · ")}`);
    }

    if (Array.isArray(extra.certificates) && extra.certificates.length) {
      details.push(`Chứng chỉ: ${extra.certificates.join(" · ")}`);
    }

    if (section.content) {
      details.push(section.content);
    }

    if (paragraph && details.length) {
      paragraph.textContent = details.join(" ");
    }

    if (decoration && extra.avatar_url) {
      const image = safeImageUrl(extra.avatar_url);

      if (image) {
        decoration.style.backgroundImage = `url("${image}")`;
        decoration.style.backgroundSize = "cover";
        decoration.style.backgroundPosition = "center";
        decoration.textContent = "";
      }
    }
  }

  function renderAbout() {
    const section = getSection("homepage_about");

    const heading = document.querySelector(
      ".teacher-content h2"
    );

    const paragraph = document.querySelector(
      ".teacher-content p"
    );

    if (section.title && heading) {
      heading.textContent = section.title;
    }

    if (section.content && paragraph) {
      paragraph.textContent = section.content;
    }
  }

  function renderCourses() {
    const section = getSection("homepage_courses");
    const items = section.extra_data?.items;

    if (!Array.isArray(items) || !items.length) {
      return;
    }

    const grid = document.querySelector(".course-grid");

    if (!grid) return;

    grid.innerHTML = items.map((course, index) => {
      const image = safeImageUrl(course.image_url);
      const name = escapeHTML(course.name || `Khóa học ${index + 1}`);
      const description = escapeHTML(course.description || "");
      const level = escapeHTML(course.level || "CHINESE COURSE");
      const price = course.price
        ? `<div class="dynamic-course-price">${escapeHTML(course.price)}</div>`
        : "";

      return `
        <article class="course-card course-dynamic">
          <span class="course-number">
            ${String(index + 1).padStart(2, "0")}
          </span>

          ${image ? `
            <img
              src="${escapeHTML(image)}"
              alt="${name}"
              loading="lazy"
              class="dynamic-course-image"
            >
          ` : ""}

          <h3>${name}</h3>
          <p>${description}</p>
          <span class="course-tag">${level}</span>
          ${price}
        </article>
      `;
    }).join("");
  }

  function renderAchievements() {
    const section = getSection("homepage_achievements");
    const items = section.extra_data?.items;

    if (!Array.isArray(items) || !items.length) {
      return;
    }

    const container = document.querySelector(".stats-grid");

    if (!container) return;

    container.innerHTML = items.map(item => `
      <div class="stat-item">
        <strong>${escapeHTML(item.title || "")}</strong>
        <span>${escapeHTML(item.description || "")}</span>
      </div>
    `).join("");
  }

  function renderContact() {
    const section = getSection("homepage_contact");
    const extra = section.extra_data || {};

    const footer = document.querySelector(".footer-inner");

    if (!footer) return;

    const links = [
      ["Email", extra.email],
      ["Facebook", extra.facebook],
      ["Zalo", extra.zalo],
      ["WeChat", extra.wechat]
    ].filter(item => item[1]);

    if (!links.length) return;

    const contact = document.createElement("div");
    contact.className = "website-contact";

    contact.innerHTML = links.map(([label, value]) => {
      const url = safeImageUrl(value);

      if (url) {
        return `<a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(label)}</a>`;
      }

      return `<span>${escapeHTML(label)}: ${escapeHTML(value)}</span>`;
    }).join(" ");

    footer.appendChild(contact);
  }

  document.addEventListener("DOMContentLoaded", loadContent);

  window.refreshPublicWebsiteContent = loadContent;
})();
