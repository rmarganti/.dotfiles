-- Pure text handling: cuts the visible screen out of Rex's screen-and-scrollback output.
local M = {}

local function split(text, separator)
  local lines, from = {}, 1
  while true do
    local at, to = text:find(separator, from, true)
    if not at then
      lines[#lines + 1] = text:sub(from)
      return lines
    end
    lines[#lines + 1] = text:sub(from, at - 1)
    from = to + 1
  end
end

local function lines_of(text)
  return split((text:gsub("\r\n", "\n")), "\n")
end

-- Styles and links can start above the screen and still be on at its first row.
local function state_after(text)
  local from, at = 1, 1
  while true do
    local found = text:find("\27[0m", at, true)
    if not found then break end
    from, at = found, found + 1
  end
  local state = {}
  for sgr in text:sub(from):gmatch("\27%[[%d;:]*m") do state[#state + 1] = sgr end
  local link
  for params, uri in text:gmatch("\27%]8;([^;\7\27]*);([^\7\27]*)") do
    link = uri ~= "" and ("\27]8;" .. params .. ";" .. uri .. "\27\\") or nil
  end
  return table.concat(state) .. (link or "")
end

--- The last `rows` rows of a vt capture, as a repaint that starts from a blank screen.
--- Rows are placed one by one with wrapping off, so it also draws correctly on a terminal
--- that is a little larger or smaller than the source.
function M.repaint(vt, rows)
  local lines = lines_of(vt)
  local first = math.max(1, #lines - rows + 1)
  local above = table.concat(lines, "\n", 1, first - 1)
  local out = { "\27[0m\27]8;;\27\\\27[?7l\27[H\27[2J", state_after(above) }
  for i = first, #lines do out[#out + 1] = ("\27[%d;1H%s"):format(i - first + 1, lines[i]) end
  return table.concat(out)
end

--- The screen's lines with soft wraps joined. `wrapped` has one line per row and
--- `unwrapped` one per line the program wrote; both may start partway through scrollback,
--- so they are matched from the bottom. A line that starts above the screen keeps only
--- its visible part. Falls back to one line per row if the two disagree.
function M.logical_lines(wrapped, unwrapped, rows)
  local physical, logical = lines_of(wrapped), lines_of(unwrapped)
  local first = math.max(1, #physical - rows + 1)
  local result, row = {}, #physical
  for i = #logical, 1, -1 do
    if row < first then break end
    local whole, visible = physical[row], physical[row]
    while #whole < #logical[i] and row > 1 and logical[i]:sub(-#whole) == whole do
      row = row - 1
      whole = physical[row] .. whole
      if row >= first then visible = whole end
    end
    if whole ~= logical[i] then
      result = {}
      for r = first, #physical do result[#result + 1] = physical[r] end
      return result
    end
    table.insert(result, 1, visible)
    row = row - 1
  end
  return result
end

return M
