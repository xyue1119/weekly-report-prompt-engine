(function () {
  "use strict";

  var LINKS = {
    overall:
      "*产品线A业务数据-日更表: https://sheets.example.com/…",
    ops:
      "*运营位数据: https://sheets.example.com/…",
    push:
      "*push数据: https://sheets.example.com/…",
    wiki: "具体实验数据参考：http://wiki.example.com/…",
  };

  var POS_LABEL = {
    "PL页": "Paylater",
    "FIN页ICON": "FIN页ICON",
    "FIN 页贷超卡位": "贷超卡位",
    "FIN页保险位置": "保险banner",
    "新人首页专区": "新人首页专区",
    "现金贷挡板页": "现金贷挡板页",
    "FIN页1行2个": "FIN页1行2个",
  };

  var ANOMALY_THRESHOLD = 0.5;
  var OPS_NOTE_THRESHOLD = 0.15;

  function num(v) {
    if (v === null || v === undefined || v === "") return null;
    var n = Number(v);
    return isNaN(n) ? null : n;
  }

  function parseIso(s) {
    return new Date(String(s).slice(0, 10) + "T12:00:00");
  }

  function addDays(isoStr, n) {
    var d = parseIso(isoStr);
    d.setDate(d.getDate() + n);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function filterRange(rows, start, end) {
    return rows.filter(function (r) {
      return r.date >= start && r.date <= end;
    });
  }

  function avgCol(rows, col) {
    var vals = rows
      .map(function (r) {
        return num(r[col]);
      })
      .filter(function (v) {
        return v !== null;
      });
    if (!vals.length) return null;
    return vals.reduce(function (a, b) {
      return a + b;
    }, 0) / vals.length;
  }

  function sumCol(rows, col) {
    return rows.reduce(function (acc, r) {
      var v = num(r[col]);
      return acc + (v !== null ? v : 0);
    }, 0);
  }

  function wowPct(cur, prev) {
    if (cur === null || prev === null || prev === 0) return null;
    return (cur - prev) / prev;
  }

  function periodLabelShort(start, end) {
    var s = parseIso(start);
    var e = parseIso(end);
    return (
      s.getMonth() +
      1 +
      "." +
      s.getDate() +
      "-" +
      (e.getMonth() + 1) +
      "." +
      e.getDate()
    );
  }

  function monthPeriodBounds(weekEnd) {
    var e = parseIso(weekEnd);
    var mtdStart =
      e.getFullYear() +
      "-" +
      String(e.getMonth() + 1).padStart(2, "0") +
      "-01";
    var prevMonth = e.getMonth();
    var prevYear = e.getFullYear();
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear -= 1;
    }
    var pmStart = prevYear + "-" + String(prevMonth).padStart(2, "0") + "-01";
    var pmEnd =
      prevYear +
      "-" +
      String(prevMonth).padStart(2, "0") +
      "-" +
      String(e.getDate()).padStart(2, "0");
    return { mtdStart: mtdStart, pmStart: pmStart, pmEnd: pmEnd };
  }

  function buildMetrics(summaryRows, opsRows, pushRows, leadsRows, weekStart, weekEnd) {
    var prevStart = addDays(weekStart, -7);
    var prevEnd = addDays(weekEnd, -7);
    var bounds = monthPeriodBounds(weekEnd);
    var curS = filterRange(summaryRows, weekStart, weekEnd);
    var prevS = filterRange(summaryRows, prevStart, prevEnd);
    var mtdS = filterRange(summaryRows, bounds.mtdStart, weekEnd);
    var pmS = filterRange(summaryRows, bounds.pmStart, bounds.pmEnd);

    var pick = function (rows, col) {
      return avgCol(rows, col);
    };

    var overall = {
      cur: {
        users: pick(curS, "总提交线索用户数"),
        leads: pick(curS, "总提交线索量"),
        dau: pick(curS, "DAU（日活）"),
        uv: pick(curS, "产品线A落地页（UV）"),
        pen: pick(curS, "产品线A渗透率"),
        conv: pick(curS, "产品线A线索提交转化率（UV）"),
      },
      prev: {
        users: pick(prevS, "总提交线索用户数"),
        leads: pick(prevS, "总提交线索量"),
        dau: pick(prevS, "DAU（日活）"),
        uv: pick(prevS, "产品线A落地页（UV）"),
        pen: pick(prevS, "产品线A渗透率"),
        conv: pick(prevS, "产品线A线索提交转化率（UV）"),
      },
      mtd: {
        users: pick(mtdS, "总提交线索用户数"),
        leads: pick(mtdS, "总提交线索量"),
        conv: pick(mtdS, "产品线A线索提交转化率（UV）"),
      },
      pm: {
        users: pick(pmS, "总提交线索用户数"),
        leads: pick(pmS, "总提交线索量"),
        conv: pick(pmS, "产品线A线索提交转化率（UV）"),
      },
    };

    var curOps = filterRange(opsRows, weekStart, weekEnd);
    var prevOps = filterRange(opsRows, prevStart, prevEnd);
    var positions = [];
    if (opsRows.length) {
      Object.keys(opsRows[0]).forEach(function (k) {
        var m = k.match(/^(.+)_曝光$/);
        if (m && m[1] !== "push" && positions.indexOf(m[1]) < 0) positions.push(m[1]);
      });
    }

    var opsHighlights = [];
    positions.forEach(function (pos) {
      if (pos === "push") return;
      var expC = avgCol(curOps, pos + "_曝光");
      var expP = avgCol(prevOps, pos + "_曝光");
      var clkC = avgCol(curOps, pos + "_点击");
      var clkP = avgCol(prevOps, pos + "_点击");
      var expWow = wowPct(expC, expP);
      var clkWow = wowPct(clkC, clkP);
      opsHighlights.push({
        position: pos,
        label: POS_LABEL[pos] || pos,
        expWow: expWow,
        clkWow: clkWow,
      });
    });

    var curPush = pushRows.filter(function (r) {
      return r.date >= weekStart && r.date <= weekEnd;
    });
    var prevPush = pushRows.filter(function (r) {
      return r.date >= prevStart && r.date <= prevEnd;
    });
    var pushClicks = sumCol(curPush, "点击量");
    var pushClicksPrev = sumCol(prevPush, "点击量");
    var pushEnter = sumCol(curOps, "push_进入车首页");
    var pushEnterPrev = sumCol(prevOps, "push_进入车首页");

    var mtdPush = pushRows.filter(function (r) {
      return r.date >= bounds.mtdStart && r.date <= weekEnd;
    });
    var pmPush = pushRows.filter(function (r) {
      return r.date >= bounds.pmStart && r.date <= bounds.pmEnd;
    });
    var mtdLeads = filterRange(leadsRows, bounds.mtdStart, weekEnd);
    var pmLeads = filterRange(leadsRows, bounds.pmStart, bounds.pmEnd);

    var push = {
      weekCount: curPush.length,
      prevWeekCount: prevPush.length,
      clickWow: wowPct(pushClicks, pushClicksPrev),
      enterWow: wowPct(pushEnter, pushEnterPrev),
      mtdLeadUsers: sumCol(mtdLeads, "线索提交用户数"),
      pmLeadUsers: sumCol(pmLeads, "线索提交用户数"),
      mtdLeadVol: sumCol(mtdLeads, "线索提交量"),
      pmLeadVol: sumCol(pmLeads, "线索提交量"),
    };

    return {
      weekStart: weekStart,
      weekEnd: weekEnd,
      label: periodLabelShort(weekStart, weekEnd),
      overall: overall,
      opsHighlights: opsHighlights,
      push: push,
    };
  }

  function parseActions(text) {
    var raw = String(text || "").trim();
    var result = {
      empty: !raw || raw === "无",
      ops: "",
      push: "",
      progress: "",
      plan: "",
      overrideReason: "",
      includeWiki: false,
      freeform: [],
    };
    if (result.empty) return result;

    if (/主导原因[:：]/.test(raw)) {
      result.overrideReason = raw.replace(/.*主导原因[:：]/, "").trim();
      return result;
    }

    var parts = raw.split(/[;\n；]+/);
    parts.forEach(function (part) {
      var p = part.trim();
      if (!p) return;
      var tag = p.match(/^\[(运营位|push|进展|计划)\]\s*(.*)$/i);
      if (tag) {
        var key = tag[1].toLowerCase();
        var body = tag[2].trim();
        if (key === "运营位") result.ops = body;
        else if (key === "push") result.push = body;
        else if (key === "进展") result.progress = body;
        else if (key === "计划") result.plan = body;
        return;
      }
      var lower = p.toLowerCase();
      if (/wiki|实验|pageid/i.test(p)) result.includeWiki = true;
      else if (/push|推送|601|文案/.test(lower)) result.push = result.push ? result.push + "；" + p : p;
      else if (/运营位|banner|icon|素材|paylater|pl页/i.test(lower))
        result.ops = result.ops ? result.ops + "；" + p : p;
      else if (/下周|计划|待|评审/.test(p)) result.plan = result.plan ? result.plan + "；" + p : p;
      else if (/完成|进展|已/.test(p)) result.progress = result.progress ? result.progress + "；" + p : p;
      else result.freeform.push(p);
    });
    return result;
  }

  function detectAnomalies(metrics) {
    var list = [];
    var o = metrics.overall;
    var uvWow = wowPct(o.cur.uv, o.prev.uv);
    var p = metrics.push;

    if (uvWow !== null && uvWow < -0.05) {
      var pushOk =
        (p.clickWow === null || p.clickWow > -0.05) &&
        (p.enterWow === null || p.enterWow > -0.05);
      if (pushOk) {
        list.push({
          id: "uv_without_push",
          message: "落地页 UV 明显下滑，但 push 点击/进首页未同向下降，请确认 §1 主要原因",
          section: "overall",
        });
      }
    }

    metrics.opsHighlights.forEach(function (h) {
      var maxAbs = Math.max(Math.abs(h.expWow || 0), Math.abs(h.clkWow || 0));
      if (maxAbs >= ANOMALY_THRESHOLD) {
        list.push({
          id: "ops_" + h.position,
          message:
            h.label +
            " 曝光/点击环比超过 " +
            ANOMALY_THRESHOLD * 100 +
            "%（曝光 " +
            (h.expWow !== null ? (h.expWow * 100).toFixed(0) : "—") +
            "%，点击 " +
            (h.clkWow !== null ? (h.clkWow * 100).toFixed(0) : "—") +
            "%），请确认是否写入 §2",
          section: "ops",
          position: h.position,
        });
      }
    });

    var usersWow = wowPct(o.cur.users, o.prev.users);
    if (usersWow !== null && usersWow < -0.03 && !list.some(function (x) { return x.id === "uv_without_push"; })) {
      var reason = dominantWeekReason(metrics, { overrideReason: "" });
      if (!reason) {
        list.push({
          id: "week_reason_unclear",
          message: "整体线索下滑，系统未能唯一确定主导因素，请补充 §1 主要原因",
          section: "overall",
        });
      }
    }
    return list;
  }

  function overallTrend(wowUsers, wowLeads) {
    if (wowUsers === null && wowLeads === null) return "整体数据平稳";
    var u = wowUsers || 0;
    var l = wowLeads || 0;
    var avg = (u + l) / 2;
    if (avg >= 0.12) return "各数据整体大幅上升";
    if (avg >= 0.03) return "各数据整体上升";
    if (avg <= -0.12) return "各数据整体明显下滑";
    if (avg <= -0.03) return "整体数据略有下滑";
    return "整体数据基本平稳";
  }

  function convTrend(wowConv) {
    if (wowConv === null || Math.abs(wowConv) < 0.02) return "转化率稳定";
    if (wowConv > 0) return "转化率小幅提升";
    return "转化率略有下降";
  }

  function monthConvTrend(mtdConv, pmConv) {
    var w = wowPct(mtdConv, pmConv);
    return convTrend(w);
  }

  function dominantWeekReason(metrics, actions) {
    if (actions.overrideReason) return actions.overrideReason;
    var o = metrics.overall;
    var p = metrics.push;
    var uvWow = wowPct(o.cur.uv, o.prev.uv);
    var dauWow = wowPct(o.cur.dau, o.prev.dau);
    var convWow = wowPct(o.cur.conv, o.prev.conv);
    var usersWow = wowPct(o.cur.users, o.prev.users);

    if (uvWow !== null && uvWow < -0.05) {
      if (
        (p.clickWow !== null && p.clickWow < -0.05) ||
        (p.enterWow !== null && p.enterWow < -0.05)
      ) {
        return "push 点击及 push 渠道进入车首页环比下降，对落地页 UV 有一定影响";
      }
      return null;
    }
    if (dauWow !== null && dauWow < -0.03 && usersWow !== null && usersWow < 0) {
      return "整体日活下降";
    }
    if (convWow !== null && convWow < -0.03 && (uvWow === null || Math.abs(uvWow) < 0.03)) {
      return "转化率下降拖累线索";
    }
    if (usersWow !== null && usersWow < -0.03) return "整体流量回落";
    if (usersWow !== null && usersWow > 0.03) return "整体流量回升";
    return "本周数据正常波动";
  }

  function opsAutoNotes(highlights, skipPositions) {
    skipPositions = skipPositions || {};
    var notes = [];
    highlights.forEach(function (h) {
      if (skipPositions[h.position]) return;
      var exp = h.expWow;
      var clk = h.clkWow;
      var mag = Math.max(Math.abs(exp || 0), Math.abs(clk || 0));
      if (mag >= OPS_NOTE_THRESHOLD && mag < ANOMALY_THRESHOLD) {
        var dir = (exp || 0) >= 0 && (clk || 0) >= 0 ? "提升" : "波动";
        if ((exp || 0) > 0.15 && (clk || 0) > 0.05) dir = "提升";
        notes.push(h.label + "曝光点击" + dir + "（正常波动范围内）");
      }
    });
    return notes;
  }

  function generateSection1(metrics, actions) {
    var o = metrics.overall;
    var usersWow = wowPct(o.cur.users, o.prev.users);
    var leadsWow = wowPct(o.cur.leads, o.prev.leads);
    var convWeekWow = wowPct(o.cur.conv, o.prev.conv);
    var monthTrend = overallTrend(
      wowPct(o.mtd.users, o.pm.users),
      wowPct(o.mtd.leads, o.pm.leads)
    );
    var monthConv = monthConvTrend(o.mtd.conv, o.pm.conv);
    var weekTrend = overallTrend(usersWow, leadsWow);
    var weekConv = convTrend(convWeekWow);
    var monthReason = "新增人群及运营位，5月份push发布数量稳定";
    var weekReason = dominantWeekReason(metrics, actions) || "请补充本周主要原因";

    return [
      "月同比：对比 4月同期，" + monthTrend + "，" + monthConv + "。主要原因：" + monthReason + "。",
      "周环比：环比上周，" + weekTrend + "，" + weekConv + "。主要原因：" + weekReason + "。",
      LINKS.overall,
    ];
  }

  function generateSection2(metrics, actions, skipPositions, confirmedAnomalies) {
    var lines = [];
    if (actions.ops) {
      lines.push(actions.ops);
    } else {
      var notes = opsAutoNotes(metrics.opsHighlights, skipPositions);
      (confirmedAnomalies || []).forEach(function (a) {
        if (a.section === "ops" && a.position) {
          var lbl = POS_LABEL[a.position] || a.position;
          notes.push(lbl + "指标波动较大（已确认）");
        }
      });
      if (notes.length) {
        lines.push("各运营位曝光点击正常波动，" + notes.join("，") + "。");
      } else {
        lines.push("各运营位曝光点击正常波动。");
      }
    }
    if (actions.includeWiki || /wiki|实验|pageid/i.test(actions.ops || "")) {
      lines.push(LINKS.wiki);
    }
    lines.push(LINKS.ops);
    if (actions.progress) {
      lines.push("2.2 上周进展：" + actions.progress);
    }
    if (actions.plan) {
      lines.push("2.3 本周计划：" + actions.plan);
    }
    return lines;
  }

  function generateSection3(metrics, actions) {
    var p = metrics.push;
    var momUsersUp = (p.mtdLeadUsers || 0) >= (p.pmLeadUsers || 0);
    var momVolUp = (p.mtdLeadVol || 0) >= (p.pmLeadVol || 0);
    var momWord =
      momUsersUp && momVolUp ? "上升" : !momUsersUp && !momVolUp ? "下降" : "有升有降";
    var lines = [];
    if (actions.push) {
      lines.push(actions.push);
    } else {
      lines.push(
        "本周发布" +
          p.weekCount +
          "条push，环比上个月线索提交用户数和提交量" +
          momWord +
          "，与排期数量稳定有关。"
      );
    }
    actions.freeform.forEach(function (line) {
      if (line && lines.indexOf(line) < 0) lines.push(line);
    });
    lines.push(LINKS.push);
    return lines;
  }

  function generate(metrics, actionsText, options) {
    options = options || {};
    var actions = parseActions(actionsText);
    var anomalies = detectAnomalies(metrics);
    var dismissed = options.dismissedAnomalyIds || [];
    var confirmed = options.confirmedAnomalyIds || [];
    var skipPositions = {};
    var confirmedItems = [];
    anomalies.forEach(function (a) {
      if (a.position && dismissed.indexOf(a.id) >= 0) skipPositions[a.position] = true;
      if (confirmed.indexOf(a.id) >= 0) confirmedItems.push(a);
    });
    var pending = anomalies.filter(function (a) {
      return confirmed.indexOf(a.id) < 0 && dismissed.indexOf(a.id) < 0;
    });

    var sections = {
      subtitle: "产品线A / 运营",
      label: metrics.label,
      overall: generateSection1(metrics, actions),
      ops: generateSection2(metrics, actions, skipPositions, confirmedItems),
      push: generateSection3(metrics, actions),
    };

    var fullLines = [sections.label, sections.subtitle, "", "1、整体数据"];
    sections.overall.forEach(function (ln) {
      fullLines.push(ln);
    });
    fullLines.push("", "2、运营位");
    sections.ops.forEach(function (ln) {
      fullLines.push(ln);
    });
    fullLines.push("", "3、push详情");
    sections.push.forEach(function (ln) {
      fullLines.push(ln);
    });

    return {
      sections: sections,
      anomalies: anomalies,
      pendingAnomalies: pending,
      fullText: fullLines.join("\n"),
      actions: actions,
    };
  }

  window.WeeklyNarrative = {
    LINKS: LINKS,
    buildMetrics: buildMetrics,
    parseActions: parseActions,
    detectAnomalies: detectAnomalies,
    generate: generate,
    ANOMALY_THRESHOLD: ANOMALY_THRESHOLD,
  };
})();
