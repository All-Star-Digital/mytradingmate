
UPDATE drip_messages SET 
  title = '👋 Welcome, {{first_name}}!',
  message = 'Hi {{first_name}}! Your 7-day free trial has started. Explore your Dashboard, set up your first trade, and see what MyTradingMate can do for you!'
WHERE day_number = 1 AND locked = false;

UPDATE drip_messages SET 
  title = '📊 {{first_name}}, Try the Trade Journal',
  message = 'Hey {{first_name}}! Log your first trade in the Trade Journal — track entries, exits, P&L, and emotional state all in one place.'
WHERE day_number = 2 AND locked = false;

UPDATE drip_messages SET 
  title = '🧮 {{first_name}}, Check Out Calculators',
  message = '{{first_name}}, did you know we have Position Size, Risk/Reward, Staking, and Currency calculators? Try them out today!'
WHERE day_number = 3 AND locked = false;

UPDATE drip_messages SET 
  title = '🎯 {{first_name}}, Set Your Goals',
  message = 'Hey {{first_name}}! Use Fire Me Up Goals to map out your trading and life goals with a structured plan. Start building your roadmap!'
WHERE day_number = 4 AND locked = false;

UPDATE drip_messages SET 
  title = '💰 {{first_name}}, Meet Budget Manager',
  message = '{{first_name}}, track income, expenses, debts, and savings goals with the Budget Manager. Financial clarity starts here!'
WHERE day_number = 5 AND locked = false;

UPDATE drip_messages SET 
  title = '⏰ {{first_name}}, Trial Ending Tomorrow!',
  message = 'Hey {{first_name}}, your free trial ends tomorrow! Upgrade now to keep all your data and unlock premium features.'
WHERE day_number = 6 AND locked = false;

UPDATE drip_messages SET 
  title = '🚀 {{first_name}}, Don''t Lose Access!',
  message = '{{first_name}}, your trial has ended. Upgrade today to continue using MyTradingMate and keep all your progress!'
WHERE day_number = 7 AND locked = false;
