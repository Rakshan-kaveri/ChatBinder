import { render } from 'preact'
import sentinel from 'sentinel-js'
import { fetchConversation } from './api'
import { getChatIdFromUrl, isSharePage } from './page'
import { watchTemporaryChatId } from './temporaryChat'
import { Menu } from './ui/Menu'
import { FloatingButton } from './ui/FloatingButton'
import { HeaderExport } from './ui/HeaderExport'
import { OPEN_SELECTOR_EVENT, QUICK_PDF_EVENT, SelectorPanel } from './ui/SelectorPanel'
import { onloadSafe } from './utils/utils'

import './i18n'

// ChatGPT A/B tests its layout, so users can get different variants at the
// same time. Each injection point notes the date it was added. Keep it for at
// least 30 days, then remove it once no variant renders it anymore.

// Added 2026-05-03.
const PROFILE_BUTTON_SELECTOR = '[data-testid="accounts-profile-button"]'
// Added 2026-09-20. Footer after the nav: 2026-09-26. Footer one level
// further up: 2026-11-04.
const SIDEBAR_SCROLL_SELECTOR = '[data-app-action-sidebar-scroll]'
// Added 2026-09-20.
const AUTOMATIONS_SELECTOR = '[data-sidebar-destination="builtin:automations"]'
// Added 2026-09-24.
const MESSAGE_UNIT_SELECTOR = '[data-chatgpt-conversation-selection-target] [data-chatgpt-search-message-ids]'
// Added 2026-09-25. The rail keeps the help and profile menus in its footer.
// Since 2026-11-04 some variants also put menus such as Pinned at the top, so
// use the last one.
const RAIL_MENU_BUTTON_SELECTOR = '[data-app-navigation-rail] button[aria-haspopup="menu"]'

// ChatBinder header button, next to Share. Added 2026-11-29.
const SHARE_BUTTON_SELECTOR = '[data-testid="share-chat-button"]'
// Added 2026-11-29. Right-hand actions of the conversation header.
const HEADER_ACTIONS_SELECTOR = '#conversation-header-actions'
// Added 2026-11-29. Fallback: the last group inside the page header.
const PAGE_HEADER_SELECTOR = '#page-header'

interface NavMenuMount {
    target: Element
    insert: (container: Element) => void
}

main()

function main() {
    // Installed before the page is ready so it is in place by the time the
    // user can send the first message of a temporary chat.
    watchTemporaryChatId()

    onloadSafe(() => {
        // eslint-disable-next-line no-console
        console.log('[Exporter] Loaded')

        const styleEl = document.createElement('style')
        styleEl.id = 'sentinel-css'
        document.head.append(styleEl)

        const injectionMap = new Map<Element, Element>()

        const injectNavMenu = ({ target, insert }: NavMenuMount) => {
            if (injectionMap.has(target)) return

            // eslint-disable-next-line no-console
            console.log('[Exporter] Injecting nav', target)

            const container = getMenuContainer()
            injectionMap.set(target, container)
            insert(container)
        }

        const syncNavMenu = () => {
            const mounts = getNavMenuMounts()
            const activeTargets = new Set(mounts.map(({ target }) => target))
            injectionMap.forEach((container, target) => {
                if (!target.isConnected || !container.isConnected || !activeTargets.has(target)) {
                    container.remove()
                    injectionMap.delete(target)
                }
            })

            mounts.forEach(injectNavMenu)
        }

        // Sentinel handles new sidebar nodes immediately. Polling remains as a
        // fallback for UI variants that replace or remove injected siblings.
        for (const selector of [PROFILE_BUTTON_SELECTOR, SIDEBAR_SCROLL_SELECTOR, RAIL_MENU_BUTTON_SELECTOR, AUTOMATIONS_SELECTOR]) {
            sentinel.on(selector, syncNavMenu)
        }
        syncNavMenu()
        setInterval(syncNavMenu, 1000)

        // Support for share page. Added 2024-09-07.
        if (isSharePage()) {
            sentinel.on(`div[role="presentation"] > .w-full > div >.flex.w-full`, (target) => {
                target.prepend(getMenuContainer())
            })
        }

        watchMessageTimestamps()
        mountExtras()
    })
}

/**
 * Where the header Export button goes in one header: right before Share,
 * else at the start of the header's action group. Returns the container to
 * insert into and the node to insert before.
 */
function getHeaderMounts(): Array<{ parent: Element, before: Element | null }> {
    const mounts: Array<{ parent: Element, before: Element | null }> = []
    const seen = new Set<Element>()
    const add = (parent: Element | null | undefined, before: Element | null) => {
        if (!parent || seen.has(parent) || parent.closest('[inert]')) return
        seen.add(parent)
        mounts.push({ parent, before })
    }

    document.querySelectorAll(SHARE_BUTTON_SELECTOR).forEach((share) => {
        // Climb out of wrappers so the button sits beside Share, not inside it.
        let node: Element = share
        while (node.parentElement && node.parentElement.children.length === 1 && !node.parentElement.matches(HEADER_ACTIONS_SELECTOR)) {
            node = node.parentElement
        }
        add(node.parentElement, node)
    })
    if (mounts.length === 0) {
        document.querySelectorAll(HEADER_ACTIONS_SELECTOR).forEach(actions => add(actions, actions.firstElementChild))
    }
    if (mounts.length === 0) {
        document.querySelectorAll(PAGE_HEADER_SELECTOR).forEach((header) => {
            const group = header.lastElementChild
            if (group && group.children.length > 0) add(group, group.firstElementChild)
        })
    }
    return mounts
}

const headerSlots = new Set<HTMLElement>()

function syncHeaderButtons() {
    const onChat = !!getChatIdFromUrl()
    headerSlots.forEach((slot) => {
        if (!slot.isConnected || !onChat) {
            render(null, slot)
            slot.remove()
            headerSlots.delete(slot)
        }
    })
    if (!onChat) return

    for (const { parent, before } of getHeaderMounts()) {
        if (parent.querySelector(':scope > .ce-header-slot')) continue
        const slot = document.createElement('span')
        slot.className = 'ce-root ce-header-slot'
        parent.insertBefore(slot, before)
        render(<HeaderExport />, slot)
        headerSlots.add(slot)
    }
}

/** Message selector panel, header Export button, fallback button, and popup commands. */
function mountExtras() {
    const root = document.createElement('div')
    root.id = 'ce-extras-root'
    document.body.append(root)
    root.className = 'ce-root'
    render(<><SelectorPanel /><FloatingButton /></>, root)
    syncHeaderButtons()
    for (const selector of [SHARE_BUTTON_SELECTOR, HEADER_ACTIONS_SELECTOR, PAGE_HEADER_SELECTOR]) {
        sentinel.on(selector, syncHeaderButtons)
    }
    setInterval(syncHeaderButtons, 1000)
    // ChatGPT can re-render <body>; keep our root attached.
    setInterval(() => {
        if (!root.isConnected) document.body.append(root)
    }, 1500)

    // Commands from the extension popup, relayed by bridge.js.
    window.addEventListener('message', (e) => {
        if (e.source !== window || e.data?.source !== 'ce-bridge') return
        if (e.data.cmd === 'open-selector') window.dispatchEvent(new Event(OPEN_SELECTOR_EVENT))
        if (e.data.cmd === 'quick-pdf') window.dispatchEvent(new Event(QUICK_PDF_EVENT))
    })
}

/**
 * The redesigned thread tags each message block with the ids it renders and
 * virtualizes off-screen turns, so stamp every block as it mounts.
 */
function watchMessageTimestamps() {
    let chatId = ''
    let createTimes: Promise<Map<string, number>> = Promise.resolve(new Map())
    // Ids that were missing after a refetch, so they do not refetch again.
    const missingIds = new Set<string>()
    // Blocks that miss the first fetch share one refetch.
    let refetch: Promise<Map<string, number>> | null = null

    const loadCreateTimes = async (id: string) => {
        const conversation = await fetchConversation(id)
        const times = new Map<string, number>()
        Object.values(conversation.mapping).forEach(({ message }) => {
            if (message?.create_time) times.set(message.id, message.create_time)
        })
        return times
    }

    const findCreateTime = (times: Map<string, number>, ids: string[]) => {
        // A block can merge several messages. Use the last one, the reply
        // the user actually sees.
        for (let i = ids.length - 1; i >= 0; i--) {
            const time = times.get(ids[i])
            if (time) return time
        }
        return null
    }

    const stamp = async (unit: Element) => {
        // Menu mirrors the timestamp setting to this attribute, and the
        // timestamps stay hidden without it, so skip the fetch until then.
        if (!document.body.hasAttribute('data-time-format')) return
        if (isSharePage()) return
        // Stamp the outermost block only.
        if (unit.parentElement?.closest('[data-chatgpt-search-message-ids]')) return

        const currentChatId = getChatIdFromUrl()
        if (!currentChatId) return
        if (currentChatId !== chatId) {
            chatId = currentChatId
            missingIds.clear()
            refetch = null
            createTimes = loadCreateTimes(chatId).catch(() => new Map())
        }

        const ids = unit.getAttribute('data-chatgpt-search-message-ids')?.split(/\s+/).filter(Boolean) ?? []
        if (ids.length === 0) return

        let createTime = findCreateTime(await createTimes, ids)
        // Messages sent after the first fetch are not in it yet.
        if (!createTime && ids.some(id => !missingIds.has(id)) && currentChatId === chatId) {
            ids.forEach(id => missingIds.add(id))
            refetch ??= loadCreateTimes(chatId)
                .catch(() => new Map<string, number>())
                .finally(() => {
                    refetch = null
                })
            createTimes = refetch
            createTime = findCreateTime(await createTimes, ids)
        }

        if (!createTime || !unit.isConnected || unit.querySelector(':scope > time[data-ce-timestamp]')) return
        unit.append(createTimestamp(createTime))
    }

    sentinel.on(MESSAGE_UNIT_SELECTOR, stamp)

    // Blocks that mounted while the setting was off, or before Menu applied
    // it on load, were skipped. Stamp them once it turns on.
    new MutationObserver(() => {
        document.querySelectorAll(MESSAGE_UNIT_SELECTOR).forEach(stamp)
    }).observe(document.body, { attributes: true, attributeFilter: ['data-time-format'] })
}

function createTimestamp(createTime: number) {
    const date = new Date(createTime * 1000)

    const timestamp = document.createElement('time')
    timestamp.className = 'ce-timestamp'
    timestamp.setAttribute('data-ce-timestamp', '')
    timestamp.dateTime = date.toISOString()
    timestamp.title = date.toLocaleString()

    const hour12 = document.createElement('span')
    hour12.setAttribute('data-time-format', '12')
    hour12.textContent = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    const hour24 = document.createElement('span')
    hour24.setAttribute('data-time-format', '24')
    hour24.textContent = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
    timestamp.append(hour12, hour24)
    return timestamp
}

function getMenuContainer() {
    const container = document.createElement('div')
    container.className = 'ce-root'
    // to overlap on the list section
    container.style.zIndex = '99'
    render(<Menu container={container} />, container)
    return container
}

function getNavMenuInsertionTarget(target: Element) {
    const wrapper = target.parentElement
    if (!wrapper || wrapper.children.length !== 1) return target

    return wrapper
}

function getNavMenuMounts(): NavMenuMount[] {
    const profileButtons = Array.from(document.querySelectorAll(PROFILE_BUTTON_SELECTOR))
    if (profileButtons.length > 0) {
        return profileButtons.map(target => ({
            target,
            insert: container => getNavMenuInsertionTarget(target).before(container),
        }))
    }

    // The redesigned shell keeps the expanded sidebar and the collapsed rail
    // mounted together and hides one with `inert`, so mount a menu in each.
    const mounts: NavMenuMount[] = []

    Array.from(document.querySelectorAll(SIDEBAR_SCROLL_SELECTOR)).forEach((scrollRoot) => {
        // The profile footer follows the scroll root, its wrapper or the nav
        // around that wrapper, depending on the variant.
        const wrapper = scrollRoot.parentElement
        const footer = [scrollRoot.nextElementSibling, wrapper?.nextElementSibling, wrapper?.parentElement?.nextElementSibling]
            .find(el => el?.querySelector('button[aria-haspopup="menu"]'))
        if (footer) {
            mounts.push({
                target: footer,
                insert: (container) => {
                    // Line up with the sidebar rows, which the footer insets, and
                    // keep a gap from the chat list that ends right above it.
                    Object.assign((container as HTMLElement).style, {
                        paddingInline: 'var(--padding-row-x)',
                        paddingTop: '8px',
                    })
                    footer.prepend(container)
                },
            })
        }
    })

    // Place the menu in its own row above the last footer menu of the rail.
    const railMenuButton = Array.from(document.querySelectorAll(RAIL_MENU_BUTTON_SELECTOR)).at(-1) ?? null
    const rail = railMenuButton?.closest('[data-app-navigation-rail]')
    const railRow = rail && Array.from(rail.children).find(row => row.contains(railMenuButton))
    if (railMenuButton && railRow) {
        mounts.push({
            target: railMenuButton,
            insert: (container) => {
                // The rail itself ignores pointer events and each row opts back in.
                (container as HTMLElement).style.pointerEvents = 'auto'
                railRow.before(container)
            },
        })
    }

    if (mounts.length > 0) return mounts

    return Array.from(document.querySelectorAll(AUTOMATIONS_SELECTOR)).map(target => ({
        target,
        insert: container => getNavMenuInsertionTarget(target).before(container),
    }))
}
