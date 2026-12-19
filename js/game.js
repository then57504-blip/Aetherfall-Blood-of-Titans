const GAME_WIDTH = 960;
const GAME_HEIGHT = 540;
const SPRITE_SCALE = 0.55;
const POSES = ['idle', 'run', 'block', 'punch', 'kick', 'jump'];

class FightScene extends Phaser.Scene {
  constructor() {
    super('FightScene');
  }

  preload() {
    const archivos = {
      jump: 'imagen-1.png',
      kick: 'imagen-2.png',
      punch: 'imagen-3.png',
      run: 'imagen-4.png',
      idle: 'imagen-5.png',
      block: 'imagen.png'
    };

    Object.keys(archivos).forEach((pose) => {
      this.load.image(pose, 'assets/' + archivos[pose]);
    });
  }

  create() {
    this.input.addPointer(3);
    this.gameOver = false;
    this.controls = { left: false, right: false, block: false };

    this.createArena();
    this.createFighters();
    this.createUI();
    this.createTouchControls();
    this.setupAI();
  }

  createArena() {
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x171b33);
    this.add.circle(780, 110, 55, 0xf5e6c8, 0.9);

    const buildings = [
      { x: 80, y: 330, w: 110, h: 240, color: 0x231b38 },
      { x: 200, y: 300, w: 90, h: 300, color: 0x2b2145 },
      { x: 310, y: 350, w: 130, h: 200, color: 0x1f1833 },
      { x: 470, y: 310, w: 100, h: 280, color: 0x2a2042 },
      { x: 600, y: 340, w: 120, h: 220, color: 0x221a37 },
      { x: 760, y: 295, w: 95, h: 310, color: 0x2c2247 },
      { x: 890, y: 350, w: 120, h: 200, color: 0x1e1730 }
    ];
    buildings.forEach((b) => {
      this.add.rectangle(b.x, b.y, b.w, b.h, b.color);
    });

    this.add.rectangle(GAME_WIDTH / 2, 480, GAME_WIDTH, 120, 0x14101f);
    this.add.rectangle(GAME_WIDTH / 2, 455, GAME_WIDTH, 12, 0x6a4c93);
  }

  makeFighter(x, facing, tint) {
    const f = this.add.rectangle(x, 370, 90, 170, 0xffffff, 0);
    this.physics.add.existing(f);
    f.body.setAllowGravity(false);
    f.body.setSize(80, 165);
    f.body.setCollideWorldBounds(true);

    f.sprite = this.add.image(x, 455, 'idle')
      .setOrigin(0.5, 1)
      .setScale(SPRITE_SCALE);
    f.tintColor = tint;
    if (tint) {
      f.sprite.setTint(tint);
    }

    f.hp = 100;
    f.maxHp = 100;
    f.facing = facing;
    f.nextAttack = 0;
    f.blocking = false;
    f.pose = null;
    f.poseUntil = 0;
    f.flashUntil = 0;
    return f;
  }

  createFighters() {
    this.player = this.makeFighter(280, 1, null);
    this.enemy = this.makeFighter(680, -1, 0xff8a8a);
    this.enemy.blockUntil = 0;
    this.enemy.aiDir = 0;
  }

  flash(fighter, color, ms) {
    fighter.flashColor = color;
    fighter.flashUntil = this.time.now + ms;
  }

  updateSprite(f, moving) {
    const now = this.time.now;
    let key = 'idle';

    if (f.pose && now < f.poseUntil) {
      key = f.pose;
    } else if (f.blocking) {
      key = 'block';
    } else if (moving) {
      key = 'run';
    }

    f.sprite.setTexture(key);
    f.sprite.x = f.x;
    f.sprite.y = 455;
    f.sprite.setFlipX(f.facing === -1);

    if (now < f.flashUntil) {
      f.sprite.setTint(f.flashColor);
    } else if (f.tintColor) {
      f.sprite.setTint(f.tintColor);
    } else {
      f.sprite.clearTint();
    }
  }

  createUI() {
    this.add.text(GAME_WIDTH / 2, 12, 'AETHERFALL: BLOOD OF TITANS', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '16px',
      color: '#c9a66b',
      fontStyle: 'bold'
    }).setOrigin(0.5, 0);

    this.add.text(40, 16, 'JUGADOR', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '18px',
      color: '#ffffff'
    });

    this.add.text(GAME_WIDTH - 40, 16, 'RIVAL', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '18px',
      color: '#ffffff'
    }).setOrigin(1, 0);

    this.hpGraphics = this.add.graphics();
    this.drawHealth();
  }

  drawHealth() {
    const g = this.hpGraphics;
    g.clear();

    g.fillStyle(0x000000, 0.55);
    g.fillRoundedRect(40, 44, 360, 28, 8);
    g.fillRoundedRect(560, 44, 360, 28, 8);

    const pw = 360 * (this.player.hp / this.player.maxHp);
    if (pw > 0) {
      g.fillStyle(0x4cc9f0, 1);
      g.fillRoundedRect(40, 44, pw, 28, 8);
    }

    const ew = 360 * (this.enemy.hp / this.enemy.maxHp);
    if (ew > 0) {
      g.fillStyle(0xff4d6d, 1);
      g.fillRoundedRect(920 - ew, 44, ew, 28, 8);
    }
  }

  createTouchControls() {
    this.makeHoldButton(80, 455, '◀',
      () => { this.controls.left = true; },
      () => { this.controls.left = false; },
      0x3a86ff);

    this.makeHoldButton(185, 455, '▶',
      () => { this.controls.right = true; },
      () => { this.controls.right = false; },
      0x3a86ff);

    this.makeHoldButton(825, 355, 'BLOQUEO',
      () => { this.controls.block = true; },
      () => { this.controls.block = false; },
      0x2ec4b6);

    this.makeTapButton(770, 465, 'GOLPE',
      () => { this.attack(this.player, this.enemy, 'punch'); },
      0xffbe0b);

    this.makeTapButton(885, 465, 'PATADA',
      () => { this.attack(this.player, this.enemy, 'kick'); },
      0xff006e);
  }

  makeHoldButton(x, y, label, onDown, onUp, color) {
    const button = this.add.rectangle(x, y, 86, 86, color, 0.75)
      .setStrokeStyle(3, 0xffffff, 0.7)
      .setInteractive({ useHandCursor: true })
      .setDepth(50);

    this.add.text(x, y, label, {
      fontFamily: 'Arial, sans-serif',
      fontSize: label.length > 2 ? '14px' : '28px',
      color: '#ffffff',
      fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(51);

    button.on('pointerdown', () => {
      button.setFillStyle(color, 1);
      onDown();
    });

    const release = () => {
      button.setFillStyle(color, 0.75);
      onUp();
    };
    button.on('pointerup', release);
    button.on('pointerout', release);
  }

  makeTapButton(x, y, label, onTap, color) {
    const button = this.add.rectangle(x, y, 100, 86, color, 0.75)
      .setStrokeStyle(3, 0xffffff, 0.7)
      .setInteractive({ useHandCursor: true })
      .setDepth(50);

    this.add.text(x, y, label, {
      fontFamily: 'Arial, sans-serif',
      fontSize: '15px',
      color: '#ffffff',
      fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(51);

    button.on('pointerdown', () => {
      button.setFillStyle(color, 1);
      onTap();
    });
    button.on('pointerup', () => button.setFillStyle(color, 0.75));
    button.on('pointerout', () => button.setFillStyle(color, 0.75));
  }

  attack(attacker, defender, type) {
    if (this.gameOver || attacker.blocking) {
      return;
    }

    const now = this.time.now;
    if (now < attacker.nextAttack) {
      return;
    }

    const config = type === 'punch'
      ? { cooldown: 380, range: 125, damage: 8, pose: 'punch', time: 220 }
      : { cooldown: 700, range: 165, damage: 13, pose: 'kick', time: 320 };

    attacker.nextAttack = now + config.cooldown;
    attacker.pose = config.pose;
    attacker.poseUntil = now + config.time;

    const dx = defender.x - attacker.x;
    const inFront = dx * attacker.facing > 0;
    const inRange = Math.abs(dx) <= config.range;

    if (!inFront || !inRange) {
      return;
    }

    this.applyHit(attacker, defender, config, type);
  }

  applyHit(attacker, defender, config, type) {
    const blocked = defender.blocking;
    const damage = blocked
      ? Math.max(1, Math.round(config.damage * 0.2))
      : config.damage;

    defender.hp = Math.max(0, defender.hp - damage);
    this.flash(defender, blocked ? 0x4dabf7 : 0xff4040, 130);

    const push = blocked ? 8 : 26;
    defender.x = Phaser.Math.Clamp(defender.x + attacker.facing * push, 90, 870);

    const hitX = (attacker.x + defender.x) / 2;

    const spark = this.add.circle(hitX, defender.y - 20, 18, 0xffe66d, 0.95).setDepth(20);
    this.tweens.add({
      targets: spark,
      alpha: 0,
      scale: 2,
      duration: 180,
      onComplete: () => spark.destroy()
    });

    const damageText = this.add.text(
      hitX,
      defender.y - 110,
      blocked ? 'BLOQUEO' : '-' + damage,
      {
        fontFamily: 'Arial, sans-serif',
        fontSize: blocked ? '20px' : '28px',
        color: blocked ? '#4dabf7' : '#ffffff',
        fontStyle: 'bold'
      }
    ).setOrigin(0.5).setDepth(20);

    this.tweens.add({
      targets: damageText,
      y: damageText.y - 45,
      alpha: 0,
      duration: 500,
      onComplete: () => damageText.destroy()
    });

    if (!blocked && type === 'kick') {
      this.cameras.main.shake(100, 0.004);
    }

    this.drawHealth();

    if (defender.hp <= 0) {
      this.finishMatch();
    }
  }

  setupAI() {
    this.time.addEvent({
      delay: 750,
      loop: true,
      callback: () => {
        if (this.gameOver) {
          return;
        }

        const dx = this.player.x - this.enemy.x;
        const distance = Math.abs(dx);

        if (distance > 150) {
          this.enemy.aiDir = Math.sign(dx);
          return;
        }

        this.enemy.aiDir = 0;
        const roll = Math.random();

        if (roll < 0.5) {
          const type = Math.random() < 0.7 ? 'punch' : 'kick';
          this.attack(this.enemy, this.player, type);
        } else if (roll < 0.8) {
          this.enemy.blocking = true;
          this.enemy.blockUntil = this.time.now + 500;
        }
      }
    });
  }

  update(time) {
    if (this.gameOver) {
      return;
    }

    this.player.facing = this.enemy.x >= this.player.x ? 1 : -1;
    this.enemy.facing = this.player.x >= this.enemy.x ? 1 : -1;

    this.player.blocking = this.controls.block;

    let pv = 0;
    if (!this.player.blocking) {
      if (this.controls.left) pv -= 220;
      if (this.controls.right) pv += 220;
    }
    this.player.body.setVelocityX(pv);

    if (this.enemy.blockUntil > 0 && time > this.enemy.blockUntil) {
      this.enemy.blocking = false;
      this.enemy.blockUntil = 0;
    }

    const ev = this.enemy.blocking ? 0 : this.enemy.aiDir * 90;
    this.enemy.body.setVelocityX(ev);

    this.updateSprite(this.player, pv !== 0);
    this.updateSprite(this.enemy, ev !== 0);
  }

  finishMatch() {
    this.gameOver = true;

    this.player.body.setVelocityX(0);
    this.enemy.body.setVelocityX(0);

    const playerWon = this.enemy.hp <= 0;

    this.add.text(GAME_WIDTH / 2, 180, 'K.O.', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '96px',
      color: '#ffffff',
      fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(60);

    this.add.text(GAME_WIDTH / 2, 270, playerWon ? '¡GANASTE!' : 'PERDISTE', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '40px',
      color: playerWon ? '#4cc9f0' : '#ff4d6d',
      fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(60);

    const restart = this.add.rectangle(GAME_WIDTH / 2, 350, 240, 64, 0x6a4c93, 0.95)
      .setStrokeStyle(3, 0xffffff, 0.8)
      .setInteractive({ useHandCursor: true })
      .setDepth(60);

    this.add.text(GAME_WIDTH / 2, 350, 'REINICIAR', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '24px',
      color: '#ffffff',
      fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(61);

    restart.on('pointerdown', () => {
      this.scene.restart();
    });
  }
}

const config = {
  type: Phaser.AUTO,
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  parent: 'game-container',
  backgroundColor: '#0b0b12',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { y: 0 }, debug: false }
  },
  scene: [FightScene]
};

new Phaser.Game(config);
