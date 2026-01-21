import { chromium } from 'playwright-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import * as fs from 'fs';
import * as path from 'path';

// 添加 stealth 插件
chromium.use(StealthPlugin());

interface TestResult {
  status: 'passed' | 'failed';
  error?: string;
  screenshots: string[];
  tracePath?: string;
  summary: string;
}

async function runLoginTest(): Promise<TestResult> {
  const screenshots: string[] = [];
  const screenshotDir = path.join(process.cwd(), 'test-results', 'screenshots');
  
  // 确保截图目录存在
  if (!fs.existsSync(screenshotDir)) {
    fs.mkdirSync(screenshotDir, { recursive: true });
  }

  let result: TestResult = {
    status: 'passed',
    screenshots: [],
    summary: ''
  };

  const browser = await chromium.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--no-first-run',
      '--no-zygote',
      '--disable-gpu',
      '--disable-blink-features=AutomationControlled',
    ],
  });

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    viewport: { width: 1920, height: 1080 },
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: {
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Accept-Encoding': 'gzip, deflate, br',
      'Cache-Control': 'no-cache',
      'Pragma': 'no-cache',
    },
  });

  const page = await context.newPage();

  try {
    // 步骤1: 打开页面
    console.log('步骤1: 打开页面 https://task-pre.renderbus.com/sso');
    await page.goto('https://task-pre.renderbus.com/sso', { 
      waitUntil: 'networkidle',
      timeout: 30000 
    });
    
    // 等待页面加载
    await page.waitForTimeout(2000);
    
    // 截图 - 登录页面
    const screenshot1 = path.join(screenshotDir, '01-login-page.png');
    await page.screenshot({ path: screenshot1, fullPage: true });
    screenshots.push(screenshot1);
    console.log('页面已打开，截图保存到:', screenshot1);

    // 检查页面是否是 403 错误
    const pageContent = await page.content();
    if (pageContent.includes('403 Forbidden')) {
      result.status = 'failed';
      result.error = '网站返回 403 Forbidden 错误，无法访问登录页面。这可能是由于：1) 网站有 IP 白名单限制 2) 网站的反爬虫机制阻止了自动化访问 3) 需要特定的网络环境才能访问';
      result.summary = '测试失败：无法访问目标网站（403 Forbidden）';
      result.screenshots = screenshots;
      
      console.log('\n========== 测试结果 ==========');
      console.log(JSON.stringify(result, null, 2));
      console.log('==============================\n');
      
      await browser.close();
      return result;
    }

    // 步骤2: 输入用户名
    console.log('步骤2: 输入用户名 "longchangkun"');
    // 等待用户名输入框出现
    const usernameInput = page.locator('input[type="text"], input[name="username"], input[name="account"], input[placeholder*="用户名"], input[placeholder*="账号"]').first();
    await usernameInput.waitFor({ state: 'visible', timeout: 10000 });
    await usernameInput.fill('longchangkun');
    console.log('用户名已输入');

    // 步骤3: 输入密码
    console.log('步骤3: 输入密码');
    const passwordInput = page.locator('input[type="password"]').first();
    await passwordInput.waitFor({ state: 'visible', timeout: 5000 });
    await passwordInput.fill('Lck123456');
    console.log('密码已输入');

    // 截图 - 填写完成
    const screenshot2 = path.join(screenshotDir, '02-filled-form.png');
    await page.screenshot({ path: screenshot2, fullPage: true });
    screenshots.push(screenshot2);

    // 步骤4: 勾选"我已阅读并同意"复选框
    console.log('步骤4: 勾选"我已阅读并同意"复选框');
    const checkbox = page.locator('input[type="checkbox"], .el-checkbox__input, .checkbox, [class*="checkbox"]').first();
    const checkboxLabel = page.locator('text=/我已阅读|阅读并同意|同意.*协议|用户协议/i').first();
    
    try {
      if (await checkbox.isVisible()) {
        await checkbox.click();
      } else if (await checkboxLabel.isVisible()) {
        await checkboxLabel.click();
      } else {
        const anyCheckbox = page.locator('[class*="check"]').first();
        await anyCheckbox.click();
      }
      console.log('复选框已勾选');
    } catch (checkboxError) {
      console.log('复选框可能已经勾选或不存在，继续执行');
    }

    // 截图 - 复选框勾选后
    const screenshot3 = path.join(screenshotDir, '03-checkbox-checked.png');
    await page.screenshot({ path: screenshot3, fullPage: true });
    screenshots.push(screenshot3);

    // 步骤5: 点击"登录"按钮
    console.log('步骤5: 点击"登录"按钮');
    const loginButton = page.locator('button:has-text("登录"), button:has-text("Login"), input[type="submit"], button[type="submit"], .login-btn, [class*="login"]').first();
    await loginButton.waitFor({ state: 'visible', timeout: 5000 });
    await loginButton.click();
    console.log('登录按钮已点击');

    // 等待页面跳转或响应
    await page.waitForTimeout(5000);

    // 验证: 检查是否跳转到首页
    console.log('验证: 检查是否登录成功并跳转到首页');
    const currentUrl = page.url();
    console.log('当前URL:', currentUrl);

    // 截图 - 登录后的页面
    const screenshot4 = path.join(screenshotDir, '04-after-login.png');
    await page.screenshot({ path: screenshot4, fullPage: true });
    screenshots.push(screenshot4);

    // 验证登录结果
    const isHomePage = currentUrl === 'https://task-pre.renderbus.com/' || 
                      (currentUrl.startsWith('https://task-pre.renderbus.com/') && !currentUrl.includes('/sso'));
    
    if (isHomePage) {
      result.status = 'passed';
      result.summary = `登录成功！当前页面URL: ${currentUrl}`;
      console.log('✅ 测试通过: 登录成功，已跳转到首页');
    } else {
      const errorText = await page.locator('.error, .el-message--error, [class*="error"]').textContent().catch(() => null);
      if (errorText) {
        result.status = 'failed';
        result.error = `登录失败，错误信息: ${errorText}`;
        result.summary = `登录失败，页面显示错误: ${errorText}`;
      } else {
        result.status = 'failed';
        result.error = `登录后未跳转到预期首页，当前URL: ${currentUrl}`;
        result.summary = `登录结果不确定，当前URL: ${currentUrl}`;
      }
      console.log('❌ 测试失败:', result.error);
    }

  } catch (error) {
    result.status = 'failed';
    result.error = error instanceof Error ? error.message : String(error);
    result.summary = `测试执行过程中出错: ${result.error}`;
    console.log('❌ 测试执行出错:', result.error);
    
    // 出错时截图
    const errorScreenshot = path.join(screenshotDir, 'error-screenshot.png');
    await page.screenshot({ path: errorScreenshot, fullPage: true }).catch(() => {});
    screenshots.push(errorScreenshot);
  }

  result.screenshots = screenshots;

  // 输出最终结果
  console.log('\n========== 测试结果 ==========');
  console.log(JSON.stringify(result, null, 2));
  console.log('==============================\n');

  // 保存结果到文件
  const resultFile = path.join(process.cwd(), 'test-results', 'test-result.json');
  fs.writeFileSync(resultFile, JSON.stringify(result, null, 2));

  await browser.close();
  return result;
}

// 运行测试
runLoginTest().catch(console.error);
