local M = {}

function M.setup()
  local config = os.getenv("XDG_CONFIG_HOME") or (os.getenv("HOME") .. "/.config")
  local bridge = config .. "/rex/launchables/bridge.js"

  local function request(payload)
    local input, err = rex.json.encode(payload)
    if not input then error(err, 0) end
    local result
    -- The GUI's PATH does not include Homebrew; use the person's login profile.
    result, err = rex.exec({ os.getenv("SHELL") or "/bin/bash", "-lc", 'exec node "$1"', "launchables", bridge }, { stdin = input, timeout = 25 })
    if not result then error(err, 0) end
    if not result.ok then error(result.stderr ~= "" and result.stderr or result.stdout, 0) end
    local decoded
    decoded, err = rex.json.decode(result.stdout)
    if not decoded then error(err, 0) end
    return decoded
  end

  rex.action({
    name = "launchables_open",
    title = "Launchables…",
    description = "Open launchables, tabs, sessions, and zoxide folders",
    run = function(ctx)
      local prepared = request({ operation = "prepare", context = ctx })
      local items = {}
      for _, choice in ipairs(prepared.choices) do
        table.insert(items, choice.item)
      end
      if #prepared.errors > 0 then
        local continued = rex.ui.input({ title = "Launchables: config warnings", value = table.concat(prepared.errors, "\n"), confirm = "Continue" })
        if continued == nil then return end
      end
      local id, why, detail = rex.ui.pick({ title = "Launchables", placeholder = "Launch or go to…", items = items })
      if id == nil then
        if why ~= "cancelled" then error(detail or why, 0) end
        return
      end
      for _, choice in ipairs(prepared.choices) do
        if choice.item.id == id then
          local result = request({ operation = "execute", action = choice.action, ctx = prepared.ctx })
          if result.focus then rex.session.focus_block(result.focus) end
          if result.select then rex.client.queue("session.select", result.select) end
          return result
        end
      end
    end,
  })
end

return M
