// Optional end-to-end browser test for a fresh, seeded demo emulator.
// Requires Playwright and a Chromium installation. Never point it at a live site.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
    const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--single-process"]});
    try {
        const page=await browser.newPage({viewport:{width:1280,height:900}});
        page.setDefaultTimeout(30000);
        const errors=[];
        page.on("pageerror",e=>errors.push(e.message));
        page.on("dialog",d=>d.accept());
        const site="http://127.0.0.1:5175";
        const seasons=()=>page.getByRole("link",{name:"Seasons",exact:true}).first().click();
        await page.goto(site+"/seasons");
        await page.getByText("Local emulator · demo data only").waitFor();
        assert.equal(await page.getByRole("button",{name:"Create SPL 10"}).count(),0);
        await page.goto(site+"/admin");
        await page.getByPlaceholder("Enter admin email").fill("admin@spl-demo.test");
        await page.getByPlaceholder("Enter password").fill("DemoOnly123!");
        await page.getByRole("button",{name:"Admin Login",exact:true}).click();
        await seasons();
        await page.getByRole("button",{name:"Create SPL 10"}).click();
        await page.getByRole("button",{name:"Initialize SPL 10"}).waitFor();
        await page.getByRole("button",{name:"Initialize SPL 10"}).click();
        await page.getByText("Upcoming · ready to activate",{exact:true}).waitFor();
        assert.equal(await page.getByText("Active",{exact:true}).count(),1);
        await page.getByLabel("Select SPL season").selectOption("10");
        await page.waitForURL(/season=10/);
        await seasons();
        await page.getByText("You are viewing SPL 10.",{exact:false}).waitFor();
        // Router links discard the search parameter; a same-tab refresh must still select SPL 10.
        await page.reload();
        await page.getByText("You are viewing SPL 10.",{exact:false}).waitFor();
        await page.getByRole("button",{name:"Activate SPL 10"}).click();
        await page.getByText("Archived · read only",{exact:true}).waitFor();
        await page.goto(site+"/settings");
        await page.getByRole("button",{name:"+ Add team",exact:true}).click();
        await page.getByRole("button",{name:"+ Add team",exact:true}).click();
        await page.getByRole("button",{name:"Save Settings to Firebase"}).click();
        await page.getByText("Settings saved successfully to Firebase",{exact:true}).waitFor();
        await page.getByLabel("Select SPL season").selectOption("9");
        await page.waitForURL(/season=9/);
        await seasons();
        await page.getByText("You are viewing SPL 9.",{exact:false}).waitFor();
        await page.getByText("Archived · read only",{exact:true}).waitFor();
        assert.deepEqual(errors,[]);
        console.log("Browser UI passed: admin login, create, initialize, switch, refresh, activate, add and save teams, historical switching.");
    } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
