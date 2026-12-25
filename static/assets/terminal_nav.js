document.addEventListener("DOMContentLoaded", () => {
  const isPostPage = document.body.dataset.pageType === "show";
  let activeIndex = 0;
  let activeModal = null;
  let lastFocusedBeforeModal = null;

  // Gerenciamento de Modais Retro Terminal (TUI)
  function openModal(modal) {
    if (!modal) return;
    if (activeModal && activeModal !== modal) {
      activeModal.hidden = true;
    }
    lastFocusedBeforeModal = document.activeElement;
    modal.hidden = false;
    activeModal = modal;

    const closeBtn = modal.querySelector("[data-modal-close]");
    if (closeBtn) closeBtn.focus();
  }

  function closeModal() {
    if (!activeModal) return;
    activeModal.hidden = true;
    activeModal = null;

    if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === "function") {
      lastFocusedBeforeModal.focus();
    }
    lastFocusedBeforeModal = null;
  }

  const modalHelp = document.getElementById("modal-help");
  const modalChangelog = document.getElementById("modal-changelog");
  const btnOpenHelp = document.getElementById("btn-open-help");
  const btnOpenChangelog = document.getElementById("btn-open-changelog");

  if (btnOpenHelp && modalHelp) {
    btnOpenHelp.addEventListener("click", (e) => {
      e.preventDefault();
      openModal(modalHelp);
    });
  }

  if (btnOpenChangelog && modalChangelog) {
    btnOpenChangelog.addEventListener("click", (e) => {
      e.preventDefault();
      openModal(modalChangelog);
    });
  }

  [modalHelp, modalChangelog].forEach((modal) => {
    if (!modal) return;

    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });

    modal.querySelectorAll("[data-modal-close]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        closeModal();
      });
    });
  });

  // Gerenciamento de Zoom para leitura de posts
  let currentZoom = parseFloat(localStorage.getItem("blog_post_zoom")) || 1.0;

  function applyZoom(newZoom) {
    currentZoom = Math.min(Math.max(newZoom, 0.7), 1.6);
    currentZoom = Math.round(currentZoom * 10) / 10;
    localStorage.setItem("blog_post_zoom", currentZoom.toString());

    const markdownBody = document.querySelector(".markdown-body");
    if (markdownBody) {
      markdownBody.style.zoom = currentZoom;
      markdownBody.style.setProperty("--content-zoom", currentZoom);
    }
  }

  function getNavItems() {
    return Array.from(document.querySelectorAll(".nav-item"));
  }

  function updateActiveState(scrollBehavior = "smooth") {
    const items = getNavItems();
    if (items.length === 0) return;

    if (activeIndex < 0) activeIndex = 0;
    if (activeIndex >= items.length) activeIndex = items.length - 1;

    items.forEach((item, idx) => {
      if (idx === activeIndex) {
        item.classList.add("active-nav-link");
        item.scrollIntoView({ block: "nearest", behavior: scrollBehavior });
      } else {
        item.classList.remove("active-nav-link");
      }
    });
  }

  function resolveHeadingFromLink(link) {
    const href = link.getAttribute("href");
    if (!href || !href.startsWith("#")) return null;

    const rawId = href.slice(1);
    let decodedId = rawId;
    try {
      decodedId = decodeURIComponent(rawId);
    } catch (_) {
      // Mantém rawId caso não seja um URI válido
    }

    return document.getElementById(decodedId) || document.getElementById(rawId);
  }

  let syncActiveHeadingFromScroll = null;

  if (isPostPage) {
    applyZoom(currentZoom);

    const btnZoomIn = document.getElementById("btn-zoom-in");
    const btnZoomOut = document.getElementById("btn-zoom-out");

    if (btnZoomIn) {
      btnZoomIn.addEventListener("click", (e) => {
        e.preventDefault();
        applyZoom(currentZoom + 0.1);
        if (syncActiveHeadingFromScroll) {
          requestAnimationFrame(syncActiveHeadingFromScroll);
        }
      });
    }

    if (btnZoomOut) {
      btnZoomOut.addEventListener("click", (e) => {
        e.preventDefault();
        applyZoom(currentZoom - 0.1);
        if (syncActiveHeadingFromScroll) {
          requestAnimationFrame(syncActiveHeadingFromScroll);
        }
      });
    }

    // Scrollspy e clique interativo no painel index:
    const scrollContainer =
      document.getElementById("post-scroll-container") ||
      document.querySelector(".post-content-col .overflow-y-auto");
    const items = getNavItems();

    if (scrollContainer && items.length > 0) {
      const headingEntries = items.map((item, idx) => ({
        idx,
        item,
        heading: resolveHeadingFromLink(item),
      }));

      let isProgrammaticScroll = false;
      let scrollUnlockTimer = null;
      let scrollTicking = false;

      function lockScrollSpyTemporarily() {
        isProgrammaticScroll = true;
        if (scrollUnlockTimer) clearTimeout(scrollUnlockTimer);
        scrollUnlockTimer = setTimeout(() => {
          isProgrammaticScroll = false;
          scrollUnlockTimer = null;
        }, 650);
      }

      syncActiveHeadingFromScroll = function () {
        if (isProgrammaticScroll) return;

        const validEntries = headingEntries.filter((entry) => entry.heading);
        if (validEntries.length === 0) return;

        let nextIndex = validEntries[0].idx;
        const isAtTop = scrollContainer.scrollTop <= 10;
        const isAtBottom =
          scrollContainer.scrollTop + scrollContainer.clientHeight >=
          scrollContainer.scrollHeight - 8;

        if (isAtTop) {
          nextIndex = validEntries[0].idx;
        } else if (isAtBottom) {
          nextIndex = validEntries[validEntries.length - 1].idx;
        } else {
          const containerRect = scrollContainer.getBoundingClientRect();
          const threshold = containerRect.top + 80;

          for (const entry of validEntries) {
            const rect = entry.heading.getBoundingClientRect();
            if (rect.top <= threshold) {
              nextIndex = entry.idx;
            } else {
              break;
            }
          }
        }

        if (nextIndex !== activeIndex) {
          activeIndex = nextIndex;
          updateActiveState("auto");
        }
      };

      scrollContainer.addEventListener(
        "scroll",
        () => {
          if (isProgrammaticScroll || scrollTicking) return;
          scrollTicking = true;
          requestAnimationFrame(() => {
            syncActiveHeadingFromScroll();
            scrollTicking = false;
          });
        },
        { passive: true }
      );

      if ("onscrollend" in scrollContainer) {
        scrollContainer.addEventListener("scrollend", () => {
          if (isProgrammaticScroll) {
            if (scrollUnlockTimer) {
              clearTimeout(scrollUnlockTimer);
              scrollUnlockTimer = null;
            }
            isProgrammaticScroll = false;
          }
        });
      }

      // Clique no mouse (e Enter via teclado) nos itens do index:
      headingEntries.forEach(({ idx, item, heading }) => {
        item.addEventListener("click", (e) => {
          if (!heading) return;
          e.preventDefault();

          activeIndex = idx;
          updateActiveState("smooth");
          lockScrollSpyTemporarily();

          heading.scrollIntoView({ behavior: "smooth", block: "start" });

          const href = item.getAttribute("href");
          if (href && history.replaceState) {
            history.replaceState(null, "", href);
          }
        });
      });

      // Se a página abrir com um hash na URL, sincroniza o highlight inicial
      if (window.location.hash) {
        const initialTarget = resolveHeadingFromLink({
          getAttribute: () => window.location.hash,
        });
        const match = headingEntries.find((entry) => entry.heading === initialTarget);
        if (match) {
          activeIndex = match.idx;
        }
      }
    }
  }

  updateActiveState("auto");

  document.addEventListener("keydown", (event) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
      return;
    }

    if (activeModal) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
      }
      return;
    }

    if (!isPostPage && (event.key === "?" || event.key === "!") && modalHelp) {
      event.preventDefault();
      openModal(modalHelp);
      return;
    }

    const items = getNavItems();

    switch (event.key) {
      case "ArrowDown":
      case "j":
      case "J":
        if (items.length > 0) {
          event.preventDefault();
          if (activeIndex < items.length - 1) {
            activeIndex++;
            updateActiveState("smooth");
          }
        }
        break;

      case "ArrowUp":
      case "k":
      case "K":
        if (items.length > 0) {
          event.preventDefault();
          if (activeIndex > 0) {
            activeIndex--;
            updateActiveState("smooth");
          }
        }
        break;

      case "Enter":
        if (items.length > 0) {
          event.preventDefault();
          const activeItem = items[activeIndex];
          if (activeItem) {
            activeItem.click();
          }
        }
        break;

      case "+":
      case "=":
        if (isPostPage) {
          event.preventDefault();
          applyZoom(currentZoom + 0.1);
          if (syncActiveHeadingFromScroll) {
            requestAnimationFrame(syncActiveHeadingFromScroll);
          }
        }
        break;

      case "-":
      case "_":
        if (isPostPage) {
          event.preventDefault();
          applyZoom(currentZoom - 0.1);
          if (syncActiveHeadingFromScroll) {
            requestAnimationFrame(syncActiveHeadingFromScroll);
          }
        }
        break;

      case "0":
        if (isPostPage && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          applyZoom(1.0);
          if (syncActiveHeadingFromScroll) {
            requestAnimationFrame(syncActiveHeadingFromScroll);
          }
        }
        break;

      case "Backspace":
      case "Escape":
        if (isPostPage) {
          event.preventDefault();
          const rootPath = document.body.dataset.rootPath || "/";
          window.location.href = rootPath;
        }
        break;

      default:
        break;
    }
  });
});
