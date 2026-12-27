
/* =========================================================
   QUYNH HANZII WORLD
   PUBLIC WEBSITE CONTENT
   SUPABASE DYNAMIC CONTENT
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

  let contentData = {};

  const $ = selector => document.querySelector(selector);

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function safeUrl(value) {
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol)
        ? url.href
        : "";
    } catch {
      return "";
    }
  }

  function section(key) {
    return contentData[key] || {};
  }

  function extra(key) {
    return section(key).extra_data || {};
  }

  function setText(element, value) {
    if (element && value !== undefined && value !== null && value !== "") {
      element.textContent = value;
    }
  }

  async function loadContent() {
    try {
      const { data, error } = await db
        .from("website_content")
        .select("*")
        .eq("is_published", true);

      if (error) throw error;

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

      console.info("QUYNH HANZII WORLD: Nội dung đã tải thành công.");
    } catch (error) {
      console.error("Lỗi tải nội dung website:", error);
    }
  }

  /* =====================================================
     1. HERO
  ===================================================== */

  function renderHero() {
    const data = section("homepage_hero");

    const heading = $(".hero-content h1");
    const paragraph = $(".hero-description");

    setText(heading, data.title);
    setText(paragraph, data.content || data.subtitle);

    const image = safeUrl(data.image_url);

    if (image) {
      const art = $(".hero-art");

      if (art) {
        art.style.backgroundImage = `url("${image}")`;
        art.style.backgroundSize = "cover";
        art.style.backgroundPosition = "center";
      }
    }
  }

  /* =====================================================
     2. TEACHER PROFILE
     Separate from homepage introduction
  ===================================================== */

  function renderTeacher() {
    const data = section("teacher_profile");
    const info = extra("teacher_profile");

    const container = $(".teacher-content");
    if (!container) return;

    const name = data.title || "Đỗ Thị Thúy Quỳnh";
    const chineseName = data.subtitle || "翠琼老师";

    const heading = container.querySelector("h2");
    const paragraph = container.querySelector("p");

    setText(heading, `${name} · ${chineseName}`);

    const details = [];

    if (info.specialization) {
      details.push(
        `<div class="teacher-detail"><strong>Chuyên môn:</strong> ${escapeHTML(info.specialization)}</div>`
      );
    }

    if (info.degree) {
      details.push(
        `<div class="teacher-detail"><strong>Học vị:</strong> ${escapeHTML(info.degree)}</div>`
      );
    }

    if (Array.isArray(info.education) && info.education.length) {
      details.push(
        `<div class="teacher-detail"><strong>Quá trình học tập:</strong> ${info.education.map(escapeHTML).join(" · ")}</div>`
      );
    }

    if (Array.isArray(info.certificates) && info.certificates.length) {
      details.push(
        `<div class="teacher-detail"><strong>Chứng chỉ:</strong> ${info.certificates.map(escapeHTML).join(" · ")}</div>`
      );
    }

    if (Array.isArray(info.experience) && info.experience.length) {
      details.push(
        `<div class="teacher-detail"><strong>Kinh nghiệm:</strong> ${info.experience.map(escapeHTML).join(" · ")}</div>`
      );
    }

    if (Array.isArray(info.achievements) && info.achievements.length) {
      details.push(
        `<div class="teacher-detail"><strong>Thành tựu:</strong> ${info.achievements.map(escapeHTML).join(" · ")}</div>`
      );
    }

    if (data.content) {
      details.push(
        `<div class="teacher-detail">${escapeHTML(data.content)}</div>`
      );
    }

    let detailBox = container.querySelector(".teacher-profile-details");

    if (!detailBox) {
      detailBox = document.createElement("div");
      detailBox.className = "teacher-profile-details";

      if (paragraph) {
        paragraph.insertAdjacentElement("afterend", detailBox);
      } else {
        container.appendChild(detailBox);
      }
    }

    detailBox.innerHTML = details.join("");

    /* Teacher avatar */

    const avatarUrl = safeUrl(
      info.avatar_url || data.image_url
    );

    const decoration = $(".teacher-decoration");

    if (decoration && avatarUrl) {
      let avatar = decoration.querySelector(".teacher-profile-avatar");

      if (!avatar) {
        avatar = document.createElement("img");
        avatar.className = "teacher-profile-avatar";
        avatar.alt = `Ảnh giáo viên ${name}`;
        decoration.insertBefore(avatar, decoration.firstChild);
      }

      avatar.src = avatarUrl;
    }

    /* Teacher gallery */

    if (Array.isArray(info.gallery) && info.gallery.length) {
      let gallery = container.querySelector(".teacher-gallery");

      if (!gallery) {
        gallery = document.createElement("div");
        gallery.className = "teacher-gallery";
        detailBox.insertAdjacentElement("afterend", gallery);
      }

      gallery.innerHTML = info.gallery.map((item, index) => {
        const url = safeUrl(
          typeof item === "string" ? item : item.url
        );

        if (!url) return "";

        const alt = typeof item === "string"
          ? `Hình ảnh giáo viên ${index + 1}`
          : item.alt || `Hình ảnh giáo viên ${index + 1}`;

        return `
          <img
            src="${escapeHTML(url)}"
            alt="${escapeHTML(alt)}"
            loading="lazy"
          >
        `;
      }).join("");
    }
  }

  /* =====================================================
     3. HOMEPAGE ABOUT
     Its own independent section
  ===================================================== */

  function renderAbout() {
    const data = section("homepage_about");

    let container = $("#homepageAboutDynamic");

    if (!container && data.title) {
      container = document.createElement("section");
      container.id = "homepageAboutDynamic";
      container.className = "section homepage-about-section";

      const teacherSection = $("#teacher");

      if (teacherSection) {
        teacherSection.insertAdjacentElement("beforebegin", container);
      } else {
        return;
      }
    }

    if (!container) return;

    container.innerHTML = `
      <div class="container">
        <div class="section-heading">
          <div class="eyebrow">ABOUT OUR WORLD</div>
          <h2>${escapeHTML(data.title || "")}</h2>
          <p>${escapeHTML(data.content || "")}</p>
        </div>
      </div>
    `;

    const image = safeUrl(data.image_url);

    if (image) {
      const img = document.createElement("img");
      img.src = image;
      img.alt = "Giới thiệu QUYNH HANZII WORLD";
      img.loading = "lazy";
      img.className = "homepage-about-image";
      container.querySelector(".container").appendChild(img);
    }
  }

  /* =====================================================
     4. COURSES
  ===================================================== */

  function renderCourses() {
    const data = section("homepage_courses");
    const items = data.extra_data?.items;

    if (!Array.isArray(items) || !items.length) return;

    const grid = $(".course-grid");
    if (!grid) return;

    grid.innerHTML = items.map((course, index) => {
      const image = safeUrl(course.image_url);

      return `
        <article class="course-card course-dynamic">
          <span class="course-number">
            ${String(index + 1).padStart(2, "0")}
          </span>

          ${image ? `
            <img
              src="${escapeHTML(image)}"
              alt="${escapeHTML(course.name || "Khóa học")}"
              class="dynamic-course-image"
              loading="lazy"
            >
          ` : ""}

          <h3>${escapeHTML(course.name || "")}</h3>

          <p>${escapeHTML(course.description || "")}</p>

          <span class="course-tag">
            ${escapeHTML(course.level || "CHINESE COURSE")}
          </span>

          ${course.price ? `
            <div class="dynamic-course-price">
              ${escapeHTML(course.price)}
            </div>
          ` : ""}
        </article>
      `;
    }).join("");
  }

  /* =====================================================
     5. ACHIEVEMENTS
  ===================================================== */

  function renderAchievements() {
    const data = section("homepage_achievements");
    const items = data.extra_data?.items;

    if (!Array.isArray(items) || !items.length) return;

    const container = $(".stats-grid");
    if (!container) return;

    container.innerHTML = items.map(item => `
      <div class="stat-item">
        <strong>${escapeHTML(item.title || "")}</strong>
        <span>${escapeHTML(item.description || "")}</span>
      </div>
    `).join("");
  }

  /* =====================================================
     6. CONTACT
  ===================================================== */

  function renderContact() {
    const data = section("homepage_contact");
    const info = data.extra_data || {};

    const footer = $(".footer-inner");
    if (!footer) return;

    let contact = footer.querySelector(".website-contact");

    const links = [
      ["Email", info.email],
      ["Facebook", info.facebook],
      ["Zalo", info.zalo],
      ["WeChat", info.wechat]
    ].filter(item => item[1]);

    if (!links.length) return;

    if (!contact) {
      contact = document.createElement("div");
      contact.className = "website-contact";
      footer.appendChild(contact);
    }

    contact.innerHTML = links.map(([label, value]) => {
      const url = safeUrl(value);

      if (url) {
        return `
          <a
            href="${escapeHTML(url)}"
            target="_blank"
            rel="noopener noreferrer"
          >${escapeHTML(label)}</a>
        `;
      }

      return `<span>${escapeHTML(label)}: ${escapeHTML(value)}</span>`;
    }).join("");
  }

  /* =====================================================
     7. PUBLIC REFRESH
  ===================================================== */

  window.refreshPublicWebsiteContent = loadContent;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadContent);
  } else {
    loadContent();
  }

})();
