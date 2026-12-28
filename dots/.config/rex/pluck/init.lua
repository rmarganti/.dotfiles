-- Pluck for Rex: keyboard hints over the focused pane. See README.md.
local M = {}

local TERMINAL = "com.superlogical.terminal"
local LABEL = "pluck"
local TAIL_BYTES = 400000

local home = os.getenv("HOME")
local config = os.getenv("XDG_CONFIG_HOME") or (home .. "/.config")
-- The overrides let a checkout run without being deployed (see README.md).
local here = os.getenv("REX_PLUCK_DIR") or (config .. "/rex/pluck")
local binary = os.getenv("REX_PLUCK_BIN") or (config .. "/herdr-app/mods/pluck/bin/herdr-app-pluck")

local function must(value, err)
  if value == nil then error(err or "unknown error", 0) end
  return value
end

local function write_file(path, text)
  local file = must(io.open(path, "wb"))
  file:write(text)
  file:close()
end

--- The end of a terminal's screen and scrollback, without moving all of a long scrollback.
local function tail(call, args)
  args.max_bytes = 4096
  local reply = must(call("format", args))
  if not reply.id then return reply.content end
  local offset, parts = math.max(0, reply.total - TAIL_BYTES), {}
  while true do
    local part = must(call("blob_read", { id = reply.id, offset = offset, max_bytes = 983040 }))
    parts[#parts + 1] = part.data
    if part.eof or part.data == "" then return table.concat(parts) end
    offset = offset + #part.data
  end
end

local function rect_of(node, id)
  if not node then return nil end
  if node.block_id == id then return node.rect end
  if node.split then return rect_of(node.split.before, id) or rect_of(node.split.after, id) end
end

--- Where a block shows in its window, as [x, y, w, h] fractions.
local function locate(view, id)
  for _, window in ipairs(view.windows or {}) do
    for _, layer in ipairs(window.layers or {}) do
      for _, block in ipairs(layer.blocks or {}) do
        if block.block_id == id then
          local zoomed = window.zoomed_block_id == id or window.tiled_zoomed_block_id == id
          local rect = zoomed and { 0, 0, 1, 1 } or must(rect_of(layer.layout, id), "No layout for this pane")
          return { window = window.window_id, block = block, rect = rect, layer = layer }
        end
      end
    end
  end
end

--- Rex for Mac runs shortcuts from the init.lua of the computer it is on. For a session on
--- another machine, run that machine's own action there, next to the pane it reads.
--- `command` is only for tests, which can't rely on a deployed config.
function M.forward(ctx, action, command)
  if not ctx.block_id then error("Focus a terminal pane first", 0) end
  local made = must(rex.session.new_block({
    session_id = ctx.session_id,
    flavor = TERMINAL .. ".shell",
    label = "pluck-start",
    options = {
      command = command or { "rex", "do", "pluck_" .. action, "-b", ctx.block_id },
      exit = { on_completion = false },
    },
  }))
  local function helper(method)
    return rex.block.call(TERMINAL, method, { session_id = ctx.session_id, block_id = made.block_id })
  end
  local code
  for _ = 1, 100 do
    local process = helper("process")
    code = process and process.last_exit and process.last_exit.exit_code
    if code then break end
    rex.sleep(0.05)
  end
  local output = code ~= 0 and helper("format")
  rex.call("block.close", { session_id = ctx.session_id, block_id = made.block_id })
  if code ~= 0 then
    error("Pluck on the remote host: " .. (output and output.content:gsub("%s+$", "") or "no answer"), 0)
  end
end

local function pluck(ctx, action)
  if ctx.server then return M.forward(ctx, action) end
  local found = ctx.block_id and locate(must(rex.session.view({})), ctx.block_id)
  if not found or found.block.creator_name ~= TERMINAL then error("Focus a terminal pane first", 0) end
  if found.block.label == LABEL then return end -- already open

  local function source(method, args)
    args = args or {}
    args.block_id = ctx.block_id
    return rex.block.call(TERMINAL, method, args)
  end
  local size = must(source("size"))
  local vt = tail(source, { format = "vt" })
  local wrapped = tail(source, { format = "text" })
  local unwrapped = tail(source, { format = "text", unwrap = true })
  local process = source("process")
  local cwd = process and process.foreground and process.foreground.cwd or home

  local screen = require("pluck.screen")
  local made = must(rex.exec({ "/usr/bin/mktemp", "-d", "-t", "rex-pluck" }))
  if not made.ok then error(made.stderr, 0) end
  local run = made.stdout:gsub("%s+$", "")
  write_file(run .. "/screen.vt", screen.repaint(vt, size.rows))
  write_file(run .. "/read.json", must(rex.json.encode({
    text = table.concat(screen.logical_lines(wrapped, unwrapped, size.rows), "\n"),
  })))
  write_file(run .. "/cwd.json", must(rex.json.encode(cwd)))

  local layer, err = rex.session.new_layer({
    window_id = found.window,
    bounds = found.rect,
    focus = true,
    layout = { block = {
      flavor = TERMINAL .. ".shell",
      label = LABEL,
      options = {
        cwd = home,
        shell = "none",
        command = { "/bin/bash", here .. "/pick.sh", run, action, tostring(size.columns), tostring(size.rows), binary, ctx.block_id },
      },
    } },
  })
  if not layer then
    rex.exec({ "/bin/rm", "-rf", run })
    error(err, 0)
  end
  return { layer_id = layer.layer_id, block_id = layer.block_ids[1] }
end

function M.setup()
  rex.action({
    name = "pluck_copy",
    title = "Pluck: Copy Visible Token",
    description = "Hint URLs, paths, SHAs and more in the focused pane; type a hint to copy",
    run = function(ctx) return pluck(ctx, "copy") end,
  })
  rex.action({
    name = "pluck_open",
    title = "Pluck: Open Visible URL",
    description = "Hint URLs in the focused pane; type a hint to open",
    run = function(ctx) return pluck(ctx, "open") end,
  })
end

return M
